import "@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "@supabase/server";
import { z } from "zod";

import type { Database } from "../_shared/database.types.ts";

class ProfileEmailError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const requestSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
}).strict();

export default {
  fetch: withSupabase<Database>({ auth: "user" }, async (request, ctx) => {
    if (request.method !== "POST") {
      return Response.json({ success: false, code: "METHOD_NOT_ALLOWED", message: "Metodo nao permitido." }, { status: 405 });
    }

    const body = requestSchema.safeParse(await request.json().catch(() => null));
    if (!body.success) {
      return Response.json({ success: false, code: "INVALID_EMAIL", message: "E-mail invalido." }, { status: 400 });
    }

    try {
      const { data: authData, error: authUserError } = await ctx.supabase.auth.getUser();
      const user = authData.user;
      if (authUserError || !user) throw new ProfileEmailError(401, "UNAUTHENTICATED", "Sessao invalida ou expirada.");

      const email = body.data.email;
      const { data: existing, error: existingError } = await ctx.supabaseAdmin
        .from("profiles")
        .select("id")
        .eq("email", email)
        .neq("id", user.id)
        .maybeSingle();
      if (existingError) throw existingError;
      if (existing) throw new ProfileEmailError(409, "EMAIL_ALREADY_EXISTS", "Este e-mail ja esta cadastrado.");

      const { data: profile, error: profileError } = await ctx.supabaseAdmin
        .from("profiles")
        .select("email")
        .eq("id", user.id)
        .single();
      if (profileError || !profile) throw new ProfileEmailError(404, "PROFILE_NOT_FOUND", "Perfil nao encontrado.");

      const previousEmail = profile.email;
      const { error: authUpdateError } = await ctx.supabaseAdmin.auth.admin.updateUserById(user.id, {
        email,
        email_confirm: true,
      });
      if (authUpdateError) throw authUpdateError;

      const { error: profileUpdateError } = await ctx.supabaseAdmin
        .from("profiles")
        .update({ email })
        .eq("id", user.id);
      if (profileUpdateError) {
        await ctx.supabaseAdmin.auth.admin.updateUserById(user.id, { email: previousEmail, email_confirm: true });
        throw profileUpdateError;
      }

      return Response.json({ success: true, email });
    } catch (error) {
      const known = error instanceof ProfileEmailError;
      return Response.json({
        success: false,
        code: known ? error.code : "EMAIL_UPDATE_FAILED",
        message: known ? error.message : "Nao foi possivel atualizar o e-mail.",
      }, { status: known ? error.status : 500 });
    }
  }),
};
