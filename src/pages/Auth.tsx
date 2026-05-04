import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { toast } from "sonner";

const Auth = () => {
  const { user, signIn, signUp } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectTo = searchParams.get("redirect") || "/";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"host" | "attendee">("attendee");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    document.title = "Sign in — Gather";
    if (user) navigate(redirectTo);
  }, [user, navigate, redirectTo]);

  const handle = async (mode: "signin" | "signup", e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const { error } =
      mode === "signin"
        ? await signIn(email, password)
        : await signUp(email, password, role);
    setSubmitting(false);
    if (error) {
      toast.error(error.message);
    } else {
      toast.success(mode === "signin" ? "Welcome back!" : "Check your email to confirm.");
      if (mode === "signin") navigate(redirectTo);
    }
  };

  return (
    <div className="container py-16 max-w-md">
      <Card>
        <CardHeader>
          <CardTitle>Welcome to Gather</CardTitle>
          <CardDescription>Sign in or create an account to continue.</CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="signin">
            <TabsList className="grid w-full grid-cols-2 mb-4">
              <TabsTrigger value="signin">Sign in</TabsTrigger>
              <TabsTrigger value="signup">Sign up</TabsTrigger>
            </TabsList>
            {(["signin", "signup"] as const).map((mode) => (
              <TabsContent key={mode} value={mode}>
                <form onSubmit={(e) => handle(mode, e)} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor={`${mode}-email`}>Email</Label>
                    <Input
                      id={`${mode}-email`}
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor={`${mode}-password`}>Password</Label>
                    <Input
                      id={`${mode}-password`}
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                  </div>
                  {mode === "signup" && (
                    <div className="space-y-2">
                      <Label>I am a...</Label>
                      <RadioGroup
                        value={role}
                        onValueChange={(v) => setRole(v as "host" | "attendee")}
                        className="grid grid-cols-2 gap-2"
                      >
                        <Label
                          htmlFor="role-attendee"
                          className="flex items-center gap-2 rounded-md border border-input p-3 cursor-pointer hover:bg-accent"
                        >
                          <RadioGroupItem id="role-attendee" value="attendee" />
                          <span>Attendee</span>
                        </Label>
                        <Label
                          htmlFor="role-host"
                          className="flex items-center gap-2 rounded-md border border-input p-3 cursor-pointer hover:bg-accent"
                        >
                          <RadioGroupItem id="role-host" value="host" />
                          <span>Host</span>
                        </Label>
                      </RadioGroup>
                    </div>
                  )}
                  <Button type="submit" className="w-full" disabled={submitting}>
                    {submitting ? "Please wait..." : mode === "signin" ? "Sign in" : "Create account"}
                  </Button>
                </form>
              </TabsContent>
            ))}
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
};

export default Auth;
