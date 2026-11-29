import superjson from "superjson";
import { schema, OutputType } from "./delete_POST.schema";
import { db } from "../../helpers/db";
import { getServerUserSession } from "../../helpers/getServerUserSession";
import { clearServerSession } from "../../helpers/getSetServerSession";

/** Deletes the signed-in reader's account and everything tied to it (App Store requires in-app deletion). */
export async function handle(request: Request) {
  let user: { id: number; email: string };
  try {
    user = (await getServerUserSession(request)).user;
  } catch {
    return new Response(superjson.stringify({ error: "Sign in again to delete your account." }), { status: 401 });
  }
  try {
    schema.parse(superjson.parse(await request.text()));
  } catch {
    return new Response(superjson.stringify({ error: "Please confirm the deletion." }), { status: 400 });
  }
  try {
    await db.transaction().execute(async (trx) => {
      await trx.deleteFrom("userBackups").where("userId", "=", user.id).execute();
      await trx.deleteFrom("sessions").where("userId", "=", user.id).execute();
      await trx.deleteFrom("passwordResetCodes").where("userId", "=", user.id).execute();
      await trx.deleteFrom("userPasswords").where("userId", "=", user.id).execute();
      await trx.deleteFrom("loginAttempts").where("email", "=", user.email).execute();
      await trx.deleteFrom("users").where("id", "=", user.id).execute();
    });
  } catch (error) {
    console.error("Account deletion failed", error instanceof Error ? error.message : error);
    return new Response(superjson.stringify({ error: "Couldn't delete your account right now. Try again." }), { status: 502 });
  }
  const response = new Response(superjson.stringify({ ok: true } satisfies OutputType), {
    headers: { "Content-Type": "application/json" },
  });
  clearServerSession(response);
  return response;
}