-- ============================================================
-- RALESUR — Fix de gestión de usuarios
-- Pegar en Supabase → SQL Editor → Run
-- Es idempotente y NO borra datos (se puede correr más de una vez).
-- ============================================================

-- ============================================================
-- 1. ROL HEREDADO DE LA ORG
--    El rol no se elige: lo define la organización.
--    org master → 'superadmin' | franquicia → 'admin'
--    Además cierra un agujero: con la policy "users_owner_manage_own_org"
--    un owner podía hacer UPDATE users SET role = 'superadmin' sobre sí mismo.
-- ============================================================

CREATE OR REPLACE FUNCTION set_user_role_from_org()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  SELECT CASE WHEN o.is_master THEN 'superadmin' ELSE 'admin' END
    INTO NEW.role
    FROM organizations o
   WHERE o.id = NEW.org_id;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trigger_set_user_role ON users;
CREATE TRIGGER trigger_set_user_role
  BEFORE INSERT OR UPDATE OF org_id, role ON users
  FOR EACH ROW EXECUTE FUNCTION set_user_role_from_org();

-- ============================================================
-- 2. TRANSFERIR OWNERSHIP (atómico)
--    Antes se hacía en 2 UPDATEs desde el cliente: al quitarse el owner
--    a sí mismo perdía el permiso RLS y el 2do UPDATE no hacía nada,
--    dejando la org SIN owner.
-- ============================================================

CREATE OR REPLACE FUNCTION transfer_ownership(new_owner_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_org_id uuid;
BEGIN
  SELECT org_id INTO v_org_id FROM users WHERE id = new_owner_id;

  IF v_org_id IS NULL THEN
    RAISE EXCEPTION 'Usuario no encontrado';
  END IF;

  IF NOT (is_superadmin() OR is_owner_in_org(v_org_id)) THEN
    RAISE EXCEPTION 'No tenés permisos para transferir el ownership de esta organización';
  END IF;

  UPDATE users SET is_owner = false WHERE org_id = v_org_id AND is_owner AND id <> new_owner_id;
  UPDATE users SET is_owner = true  WHERE id = new_owner_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION transfer_ownership(uuid) FROM public, anon;
GRANT  EXECUTE ON FUNCTION transfer_ownership(uuid) TO authenticated;

-- ============================================================
-- 3. BORRAR USUARIO (perfil + cuenta de auth)
--    Antes solo se borraba public.users: la cuenta de auth.users quedaba
--    viva (podía seguir logueándose) y el email no se podía reutilizar.
--    Borrando de auth.users, el CASCADE borra el perfil y el trigger
--    trigger_transfer_ownership reasigna el owner si hace falta.
-- ============================================================

CREATE OR REPLACE FUNCTION delete_org_user(target_user_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_org_id uuid;
BEGIN
  SELECT org_id INTO v_org_id FROM users WHERE id = target_user_id;

  IF v_org_id IS NULL THEN
    RAISE EXCEPTION 'Usuario no encontrado';
  END IF;

  IF NOT (is_superadmin() OR is_owner_in_org(v_org_id)) THEN
    RAISE EXCEPTION 'No tenés permisos para borrar usuarios de esta organización';
  END IF;

  DELETE FROM auth.users WHERE id = target_user_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION delete_org_user(uuid) FROM public, anon;
GRANT  EXECUTE ON FUNCTION delete_org_user(uuid) TO authenticated;

-- ============================================================
-- 4. REVISIÓN MANUAL (no modifica nada)
--    Usuarios cuyo rol no coincide con su org. Si alguno aparece
--    (ej: creado como 'admin' dentro de la org master), decidí si
--    moverlo a una franquicia o borrarlo. No se corrige solo para
--    no promover a nadie a superadmin sin querer.
-- ============================================================

SELECT u.email, u.role, o.name AS org, o.is_master
  FROM users u
  JOIN organizations o ON o.id = u.org_id
 WHERE u.role <> CASE WHEN o.is_master THEN 'superadmin' ELSE 'admin' END;
