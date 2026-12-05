import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/brand/logo";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { SiteFooter } from "@/components/app/footer";
import { RegisterForm } from "./register-form";
import { getSession } from "@/lib/auth";
import { REGISTRATION_CLOSED_MESSAGE, registrationDisabled } from "@/lib/registration";

export const dynamic = "force-dynamic";

export default async function RegisterPage() {
  const session = await getSession();
  if (session) redirect("/dashboard");
  // With REGISTRATION_DISABLED=true the API refuses every sign-up (403), so
  // showing the form would only lead to an error after filling it in.
  const closed = registrationDisabled();
  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-br from-background via-background to-primary/5">
      <main className="flex flex-1 flex-col items-center justify-center px-4 py-10">
        <div className="mb-8 flex flex-col items-center text-center">
          <Logo size={72} showWordmark={false} />
          <h1 className="mt-4 text-2xl font-bold tracking-tight">Universitas Gajayana</h1>
          <p className="text-sm text-muted-foreground">Pendaftaran Akun unigamalang</p>
        </div>

        <Card className="w-full max-w-md">
          {closed ? (
            <CardHeader>
              <CardTitle>Pendaftaran Ditutup</CardTitle>
              <CardDescription>{REGISTRATION_CLOSED_MESSAGE}</CardDescription>
            </CardHeader>
          ) : (
            <CardHeader>
              <CardTitle>Daftar Akun Baru</CardTitle>
              <CardDescription>
                Pendaftaran hanya untuk email <span className="font-semibold text-foreground">@unigamalang.ac.id</span>.
                Unit kerja Anda akan ditetapkan oleh Super Admin setelah mendaftar.
              </CardDescription>
            </CardHeader>
          )}
          <CardContent>
            {!closed && <RegisterForm />}
            <p className="mt-4 text-center text-sm text-muted-foreground">
              Sudah punya akun?{" "}
              <Link href="/login" className="font-medium text-primary hover:underline">
                Masuk di sini
              </Link>
            </p>
          </CardContent>
        </Card>
      </main>
      <SiteFooter />
    </div>
  );
}
