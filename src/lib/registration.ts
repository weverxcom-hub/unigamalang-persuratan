/**
 * Self-registration switch. Set REGISTRATION_DISABLED=true (recommended in
 * production) so only a Super Admin creates accounts (POST /api/users).
 *
 * Read at call time, not module load, so the API route, the login page link
 * and the /register page always agree with the deployed environment.
 */
export function registrationDisabled(
  env: Record<string, string | undefined> = process.env
): boolean {
  return env.REGISTRATION_DISABLED === "true";
}

/** Shown wherever self-registration would otherwise be offered. */
export const REGISTRATION_CLOSED_MESSAGE =
  "Akun dibuatkan oleh Super Admin. Hubungi PIC unit Anda atau Super Admin BAU untuk mendapatkan akun.";
