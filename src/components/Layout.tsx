import { Link, useLocation } from "react-router-dom";
import { Button } from "./ui/button";
import { BookOpen, LayoutDashboard, Plus, Library, BarChart3 } from "lucide-react";
import { cn } from "@/lib/utils";

export const Layout = ({ children }: { children: React.ReactNode }) => {
  const location = useLocation();

  const navItems = [
    { icon: LayoutDashboard, label: "Dashboard", path: "/" },
    { icon: Plus, label: "Add Article", path: "/add" },
    { icon: Library, label: "Articles", path: "/articles" },
    { icon: BarChart3, label: "Analytics", path: "/analytics" },
  ];

  return (
    <div className="min-h-screen bg-background relative overflow-hidden">
      {/* Floating orbs background */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute top-20 left-10 w-72 h-72 bg-blue-600/10 rounded-full blur-3xl animate-float" />
        <div className="absolute bottom-20 right-10 w-96 h-96 bg-emerald-500/8 rounded-full blur-3xl animate-float" style={{ animationDelay: '2s' }} />
        <div className="absolute top-1/2 left-1/2 w-80 h-80 bg-amber-500/8 rounded-full blur-3xl animate-float" style={{ animationDelay: '4s' }} />
      </div>

      <header className="sticky top-4 z-50 w-full px-4 md:px-6">
        <div className="container mx-auto">
          <div className="relative backdrop-blur-xl bg-card/40 border border-border/50 rounded-2xl shadow-2xl">
            <div className="absolute inset-0 bg-gradient-to-r from-primary/10 via-transparent to-secondary/10 rounded-2xl" />
            <div className="relative flex h-16 items-center justify-between px-6">
              <Link to="/" className="flex items-center gap-3 group">
                <div className="relative">
                  <BookOpen className="h-7 w-7 text-primary transition-transform group-hover:scale-110" />
                  <div className="absolute inset-0 bg-primary/20 blur-xl rounded-full" />
                </div>
                <span className="text-xl font-bold bg-gradient-to-r from-primary via-accent to-secondary bg-clip-text text-transparent animate-slide-up">
                  UPSC CAKM
                </span>
              </Link>
              
              <nav className="hidden md:flex items-center gap-2">
                {navItems.map((item, idx) => {
                  const Icon = item.icon;
                  const isActive = location.pathname === item.path;
                  return (
                    <Link key={item.path} to={item.path}>
                      <Button
                        variant={isActive ? "default" : "ghost"}
                        size="sm"
                        className={cn(
                          "gap-2 rounded-xl transition-all duration-300",
                          isActive 
                            ? "bg-gradient-to-r from-primary to-accent shadow-lg shadow-primary/50" 
                            : "hover:bg-muted/50 hover:scale-105"
                        )}
                        style={{ animationDelay: `${idx * 0.1}s` }}
                      >
                        <Icon className="h-4 w-4" />
                        {item.label}
                      </Button>
                    </Link>
                  );
                })}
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
                        className={cn(
                          "h-9 w-9 rounded-xl",
                          isActive && "bg-gradient-to-r from-primary to-accent shadow-lg shadow-primary/50"
                        )}
                      >
                        <Icon className="h-4 w-4" />
                      </Button>
                    </Link>
                  );
                })}
              </nav>
            </div>
          </div>
        </div>
      </header>

      <main className="container py-8 relative z-10">{children}</main>
    </div>
  );
};
