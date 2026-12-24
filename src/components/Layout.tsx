import { Link, useLocation, useNavigate } from "react-router-dom";
import { Button } from "./ui/button";
import { BookOpen, LayoutDashboard, Plus, Library, BarChart3, LogOut, Newspaper } from "lucide-react";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { ArticleMcpTools } from "./ArticleMcpTools";
import { McpConnectDialog } from "./McpConnectDialog";

export const Layout = ({ children }: { children: React.ReactNode }) => {
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate("/auth");
  };

  const navItems = [
    { icon: LayoutDashboard, label: "Dashboard", path: "/" },
    { icon: Plus, label: "Add Article", path: "/add" },
    { icon: Library, label: "Articles", path: "/articles" },
    { icon: Newspaper, label: "Newspapers", path: "/newspapers" },
    { icon: BarChart3, label: "Analytics", path: "/analytics" },
  ];

  return (
    <div className="min-h-screen bg-background">
      <ArticleMcpTools />
      <header className="sticky top-0 z-50 w-full border-b border-border bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/80">
        <div className="container mx-auto">
          <div className="flex h-16 items-center justify-between px-4">
            <Link to="/" className="flex items-center gap-2 group">
              <BookOpen className="h-6 w-6 text-primary" />
              <span className="text-lg font-semibold text-foreground">
                UPSC CAKM
              </span>
            </Link>
            
            <nav className="hidden md:flex items-center gap-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = location.pathname === item.path;
                return (
                  <Link key={item.path} to={item.path}>
                    <Button
                      variant={isActive ? "default" : "ghost"}
                      size="sm"
                      className="gap-2"
                    >
                      <Icon className="h-4 w-4" />
                      {item.label}
                    </Button>
                  </Link>
                );
              })}
              <McpConnectDialog />
              <Button variant="ghost" size="sm" className="gap-2 text-muted-foreground" onClick={handleLogout}>
                <LogOut className="h-4 w-4" />
                Logout
              </Button>
            </nav>

            <nav className="md:hidden flex items-center gap-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = location.pathname === item.path;
                return (
                  <Link key={item.path} to={item.path}>
                    <Button
                      variant={isActive ? "default" : "ghost"}
                      size="icon"
                      className="h-9 w-9"
                    >
                      <Icon className="h-4 w-4" />
                    </Button>
                  </Link>
                );
              })}
              <McpConnectDialog />
              <Button variant="ghost" size="icon" className="h-9 w-9 text-muted-foreground" onClick={handleLogout}>
                <LogOut className="h-4 w-4" />
              </Button>
            </nav>
          </div>
        </div>
      </header>

      <main className="container mx-auto py-6 px-4">{children}</main>
    </div>
  );
};
