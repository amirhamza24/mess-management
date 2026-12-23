"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, ArrowRight, Loader2, Lock, Mail } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import type { z } from "zod";
import { Field } from "@/components/common/field";
import { PasswordInput } from "@/components/common/password-input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/components/providers/i18n-provider";
import { login } from "@/actions/auth";
import type { TKey } from "@/i18n";
import { errorKey } from "@/lib/errors";
import { loginSchema } from "@/lib/validation";
import { AuthCard, AuthRow } from "./auth-shell";
import { useInvalidToast } from "@/lib/use-invalid-toast";

type Values = z.infer<typeof loginSchema>;

export function LoginForm() {
  const { t } = useI18n();
  const { onInvalid } = useInvalidToast();
  const router = useRouter();
  const params = useSearchParams();

  const form = useForm<Values>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "", remember: true },
  });
  const { errors, isSubmitting } = form.formState;

  // Account-state messages (pending / rejected / suspended) stay visible on the card.
  const [notice, setNotice] = useState<TKey | null>(() => {
    const reason = params.get("error");
    return reason?.startsWith("ACCOUNT_") ? errorKey(reason) : null;
  });

  const onSubmit = async (values: Values) => {
    const result = await login(values);
    if (!result.ok) {
      if (result.error.startsWith("ACCOUNT_"))
        setNotice(errorKey(result.error));
      else toast.error(t(errorKey(result.error)));
      return;
    }
    toast.success(t("auth.loginSuccess"));
    const next = params.get("next");
    router.replace(
      next && next.startsWith("/") && !next.startsWith("//")
        ? next
        : "/dashboard",
    );
    router.refresh();
  };

  return (
    <AuthCard
      title={t("auth.loginTitle")}
      description={t("auth.loginSubtitle")}
      footer={
        <>
          {t("auth.noAccount")}{" "}
          <Link
            href="/register"
            className="font-medium text-primary hover:underline"
          >
            {t("auth.register")}
          </Link>
        </>
      }
    >
      {notice && (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2.5 rounded-lg border border-warning/30 bg-warning-soft/60 px-3.5 py-3 text-sm"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0 text-warning" />
          {t(notice)}
        </div>
      )}
      <form
        onSubmit={form.handleSubmit(onSubmit, onInvalid)}
        className="grid grid-cols-1 gap-4"
        noValidate
      >
        <AuthRow index={0}>
          <Field
            label={t("auth.email")}
            htmlFor="email"
            error={errors.email?.message}
          >
            <div className="group relative">
              <Mail className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground transition-colors group-focus-within:text-primary" />
              <Input
                id="email"
                type="email"
                autoComplete="email"
                placeholder={t("auth.placeholderEmail")}
                aria-invalid={!!errors.email}
                className="h-11 pl-9"
                {...form.register("email")}
              />
            </div>
          </Field>
        </AuthRow>
        <AuthRow index={1}>
          <Field
            label={
              <span className="flex w-full items-center justify-between">
                {t("auth.password")}
                <Link
                  href="/forgot-password"
                  className="text-xs font-normal text-primary hover:underline"
                >
                  {t("auth.forgotPassword")}
                </Link>
              </span>
            }
            htmlFor="password"
            error={errors.password?.message}
          >
            <div className="group relative">
              <Lock className="pointer-events-none absolute top-1/2 left-3 z-10 size-4 -translate-y-1/2 text-muted-foreground transition-colors group-focus-within:text-primary" />
              <PasswordInput
                id="password"
                autoComplete="current-password"
                aria-invalid={!!errors.password}
                className="h-11 pl-9"
                {...form.register("password")}
              />
            </div>
          </Field>
        </AuthRow>
        <AuthRow index={2}>
          <Controller
            control={form.control}
            name="remember"
            render={({ field }) => (
              <label className="flex w-fit cursor-pointer items-center gap-2 text-sm text-muted-foreground select-none">
                <Checkbox
                  checked={field.value}
                  onCheckedChange={(v) => field.onChange(v === true)}
                />
                {t("auth.rememberMe")}
              </label>
            )}
          />
        </AuthRow>
        <AuthRow index={3}>
          <Button
            type="submit"
            size="lg"
            disabled={isSubmitting}
            className="group relative mt-1 h-11 w-full overflow-hidden border-0 bg-linear-to-r from-violet-600 via-fuchsia-600 to-indigo-600 bg-size-[200%_100%] bg-left text-white shadow-lg shadow-violet-500/30 transition-[background-position,box-shadow,transform] duration-500 hover:bg-right hover:shadow-xl hover:shadow-fuchsia-500/30 active:scale-[0.99]"
          >
            <span
              aria-hidden
              className="animate-auth-shimmer pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-linear-to-r from-transparent via-white/35 to-transparent"
            />
            <span className="relative flex items-center gap-2">
              {isSubmitting && <Loader2 className="animate-spin" />}
              {isSubmitting ? t("auth.loggingIn") : t("auth.login")}
              {!isSubmitting && (
                <ArrowRight className="transition-transform duration-300 group-hover:translate-x-1" />
              )}
            </span>
          </Button>
        </AuthRow>
      </form>
    </AuthCard>
  );
}
