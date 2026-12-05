"use client";

import { useForm } from "react-hook-form";


import { Button } from "@/components/ui/button";

import { useSubscribeNewsletter } from "@/hooks/newsletter";
import { useT } from "@/hooks/use-t";

// same checks / messages as before, without bundling zod in the footer
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const makeEmailRules = (t) => ({
  setValueAs: (v) => (typeof v === "string" ? v.trim() : v),
  required: t("Email is required"),
  pattern: { value: EMAIL_RE, message: t("Please enter a valid email address") },
});

export default function Newsletter() {
  const t = useT();
  const emailRules = makeEmailRules(t);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    defaultValues: {
      email: "",
    },
  });

  const subscribeMutation = useSubscribeNewsletter(() => {
    reset();
  });

  const onSubmit = (data) => {
    subscribeMutation.mutate(data);
  };

  return (
    <div>
      <h2 className="heading-h3-size text-lg font-semibold text-white">
        {t("Sign Up to Newsletter")}
      </h2>

      <p className="mt-4 text-[14px] leading-6 text-gray-400">
        {t("Subscribe for product updates and project stories.")}
      </p>

      <form
        onSubmit={handleSubmit(onSubmit)}
        className="mt-5"
      >
        <div className="flex overflow-hidden rounded-full border border-white/15">
          <input
            type="email"
            placeholder={t("Your email address")}
            {...register("email", emailRules)}
            disabled={subscribeMutation.isPending}
            className="h-11 flex-1 bg-transparent px-5 text-sm text-white placeholder:text-gray-500 outline-none"
          />

          <Button
            type="submit"
            disabled={subscribeMutation.isPending}
            className="h-11 rounded-none rounded-r-full bg-[oklch(0.5164_0.2011_28.1378)] px-7 text-white hover:opacity-90"
          >
            {subscribeMutation.isPending ? t("Submitting...") : t("Sign Up")}
          </Button>
        </div>

        {errors.email && (
          <p className="mt-2 px-2 text-xs text-red-400">
            {errors.email.message}
          </p>
        )}

        {subscribeMutation.isSuccess && (
          <p className="mt-3 px-2 text-sm text-green-400">
            {subscribeMutation.data?.message ||
              t("Thank you for subscribing to our newsletter.")}
          </p>
        )}

        {subscribeMutation.isError && (
          <p className="mt-3 px-2 text-sm text-red-400">
            {subscribeMutation.error?.response?.data?.message ||
              t("Something went wrong. Please try again.")}
          </p>
        )}
      </form>

 
    </div>
  );
}