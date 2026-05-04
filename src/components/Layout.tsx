import { Link, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useProfile } from "@/hooks/useProfile";
import { Button } from "@/components/ui/button";
import { CalendarDays, LayoutDashboard, LogOut, Plus, Ticket, Shield } from "lucide-react";

const Layout = () => {
  const { user, signOut } = useAuth();
  const { role } = useProfile();
  const navigate = useNavigate();

  const handleSignOut = async () => {
    await signOut();
    navigate("/");
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="border-b border-border bg-card/50 backdrop-blur-sm sticky top-0 z-10">
        <nav className="container flex h-16 items-center justify-between">
          <Link to="/" className="flex items-center gap-2 font-semibold text-lg">
            <CalendarDays className="h-5 w-5 text-primary" />
            <span>Gather</span>
          </Link>
          <div className="flex items-center gap-3">
            {user ? (
              <>
                {role === "host" && (
                  <>
                    <Button asChild size="sm" variant="secondary">
                      <Link to="/events/new">
                        <Plus className="h-4 w-4 mr-2" />
                        Create event
                      </Link>
                    </Button>
                    <Button asChild size="sm" variant="ghost">
                      <Link to="/review">
                        <Shield className="h-4 w-4 mr-2" />
                        Review
                      </Link>
                    </Button>
                  </>
                )}
                <Button asChild size="sm" variant="ghost">
                  <Link to="/my-events">
                    <LayoutDashboard className="h-4 w-4 mr-2" />
                    My events
                  </Link>
                </Button>
                <Button asChild size="sm" variant="ghost">
                  <Link to="/tickets">
                    <Ticket className="h-4 w-4 mr-2" />
                    My tickets
                  </Link>
                </Button>
                <span className="text-sm text-muted-foreground hidden sm:inline">
                  {user.email}
                </span>
                <Button variant="ghost" size="sm" onClick={handleSignOut}>
                  <LogOut className="h-4 w-4 mr-2" />
                  Sign out
                </Button>
              </>
            ) : (
              <Button asChild size="sm">
                <Link to="/auth">Sign in</Link>
              </Button>
            )}
          </div>
        </nav>
      </header>
      <main className="flex-1">
        <Outlet />
      </main>
      <footer className="border-t border-border py-6 text-center text-sm text-muted-foreground">
        Built for community events
      </footer>
    </div>
  );
};

export default Layout;
