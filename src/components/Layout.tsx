import { Link, useLocation, Outlet } from "react-router-dom"
import { useAuth } from "@/hooks/useAuth"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet"
import {
  LayoutDashboard,
  Search,
  FilePlus,
  Users,
  LogOut,
  Menu,
} from "lucide-react"
import { useState } from "react"

export default function Layout() {
  const { profile, isSuperadmin, signOut } = useAuth()
  const location = useLocation()
  const [open, setOpen] = useState(false)

  const links = [
    { to: "/", label: "Dashboard", icon: LayoutDashboard },
    { to: "/invoices/new", label: "Registrar Factura", icon: FilePlus },
    { to: "/search", label: "Buscar Cliente", icon: Search },
    ...(isSuperadmin
      ? [{ to: "/franchisees", label: "Franquiciados", icon: Users }]
      : []),
  ]

  const NavLinks = ({ onClick }: { onClick?: () => void }) => (
    <nav className="flex flex-col gap-1">
      {links.map((link) => {
        const Icon = link.icon
        const active = location.pathname === link.to
        return (
          <Link
            key={link.to}
            to={link.to}
            onClick={onClick}
            className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
              active
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
            }`}
          >
            <Icon className="h-4 w-4" />
            {link.label}
          </Link>
        )
      })}
    </nav>
  )

  return (
    <div className="min-h-screen bg-background">
      {/* Desktop sidebar */}
      <aside className="fixed left-0 top-0 z-30 hidden h-screen w-64 border-r bg-card md:block">
        <div className="flex h-full flex-col">
          <div className="border-b px-6 py-4">
            <h1 className="text-xl font-bold">Ralesur</h1>
            <p className="text-xs text-muted-foreground truncate">
              {profile?.name}
            </p>
          </div>
          <div className="flex-1 overflow-auto px-3 py-4">
            <NavLinks />
          </div>
          <div className="border-t p-3">
            <Button
              variant="ghost"
              className="w-full justify-start gap-3 text-muted-foreground"
              onClick={signOut}
            >
              <LogOut className="h-4 w-4" />
              Cerrar Sesión
            </Button>
          </div>
        </div>
      </aside>

      {/* Mobile header */}
      <header className="sticky top-0 z-30 flex h-14 items-center gap-4 border-b bg-card px-4 md:hidden">
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon">
              <Menu className="h-5 w-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-64 p-0">
            <div className="flex h-full flex-col">
              <div className="border-b px-6 py-4">
                <h1 className="text-xl font-bold">Ralesur</h1>
                <p className="text-xs text-muted-foreground truncate">
                  {profile?.name}
                </p>
              </div>
              <div className="flex-1 overflow-auto px-3 py-4">
                <NavLinks onClick={() => setOpen(false)} />
              </div>
              <div className="border-t p-3">
                <Button
                  variant="ghost"
                  className="w-full justify-start gap-3 text-muted-foreground"
                  onClick={signOut}
                >
                  <LogOut className="h-4 w-4" />
                  Cerrar Sesión
                </Button>
              </div>
            </div>
          </SheetContent>
        </Sheet>
        <h1 className="text-lg font-bold">Ralesur</h1>
      </header>

      {/* Main content */}
      <main className="md:ml-64">
        <div className="container mx-auto max-w-5xl p-4 md:p-8">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
