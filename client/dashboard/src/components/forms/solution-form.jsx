"use client";
// Solution on one or more sites (like product pages): pick Global and / or
// countries on top; every site gets its own tab with its own URL slug,
// title, content, SEO, FAQs and language versions (site-content-tabs.jsx).
// Pictures, category, date and status are the same on every site.
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, LoaderCircleIcon, XIcon } from "lucide-react";
import { Controller, FormProvider, useForm } from "react-hook-form";
import { cn } from "@/lib/utils";
import { Alert, AlertDescription } from "../ui/alert";
import { getFormErrors } from "@/lib/get-form-errors";
import { useCallback, useEffect, useMemo, useState } from "react";
import Loader from "../loader";
import ErrorMessage from "../ui/error";
import { useRouter } from "next/navigation";
import FileUpload from "@/components/file-uploader";
import Image from "next/image";
import { Separator } from "../ui/separator";
import { toast } from "sonner";
import CustomCommandMenu from "../custom-command-menu";
import { useFormattedCategories } from "@/hooks/use-categories";
import { useSolution, useCreateSolution, useUpdateSolution } from "@/hooks/use-solutions";
import z from "zod";
import { DatePicker } from "../ui/date-picker";
import moment from "moment";
import { GLOBAL_COUNTRY, withSavedOptions } from "./seo-tabs";
import { StatusField, statusSchema } from "./status-field";
import {
  SitePicker,
  SiteTabs,
  fromSitesForm,
  siteTabSchema,
  sitesSchema,
  toSitesForm,
} from "./site-content-tabs";
import { fileUrl } from "@/lib/file-url";

const defaultValues = {
  status: "active",
  date: null,
  // selected sites [{ label, value }] — "Global" = main site
  city: [],
  // { [site]: tab } — see site-content-tabs.jsx
  country_content: {},
};

export const schema = z.object({
  date: z.coerce.date().optional().nullish(),
  category_id: z.string({ required_error: "Category is required" }).uuid("Category is required"),
  status: statusSchema,
  city: sitesSchema,
  // only selected sites are kept in the form (see SitePicker)
  country_content: z.record(z.string(), siteTabSchema),
});

export default function SolutionForm({ id, type }) {
  const router = useRouter();

  const [files, setFiles] = useState({ pictures: [] });
  const [fileUrls, setFileUrls] = useState({ picture_urls: [] });
  const methods = useForm({
    resolver: zodResolver(schema),
    defaultValues,
  });

  const {
    handleSubmit,
    formState: { errors },
    reset,
    setError,
    control,
    watch,
  } = methods;
  const createMutation = useCreateSolution(() => {
    reset();
    router.push("/solutions?page=1&limit=10");
    toast.success("Created.");
  });
  const updateMutation = useUpdateSolution(id, () => {
    reset();
    router.push("/solutions?page=1&limit=10");
    toast.success("Updated.");
  });
  const { data, isLoading, isError, error } = useSolution(id);
  const {
    data: categories,
    isLoading: isCategoryLoading,
    isError: isCategoryError,
    error: categoryError,
  } = useFormattedCategories("");

  const siteOptions = useMemo(() => withSavedOptions(data?.city), [data]);
  const labelOf = useCallback(
    (value) =>
      value === GLOBAL_COUNTRY
        ? "Global"
        : (siteOptions.find((o) => o.value === value)?.label ?? value),
    [siteOptions],
  );

  const onSubmit = (values) => {
    if (!fileUrls?.picture_urls?.length && !files.pictures.length) {
      return setError("pictures", {
        type: "manual",
        message: "At least 1 picture is required*",
      });
    }

    const payload = {
      category_id: values.category_id,
      date: values.date,
      status: values.status,
      ...fromSitesForm(values),
    };
    // no date picked => today (new solution) / unchanged
    if (!payload.date) delete payload.date;

    const formData = new FormData();
    files.pictures.forEach((file) => formData.append("pictures", file));
    Object.entries(payload).forEach(([key, value]) => {
      formData.append(
        key,
        value !== null && typeof value === "object"
          ? JSON.stringify(value)
          : (value ?? ""),
      );
    });

    if (type === "edit") {
      Object.entries(fileUrls).forEach(([key, list]) => {
        formData.append(key, JSON.stringify(list));
      });
    }

    type === "create"
      ? createMutation.mutate(formData)
      : updateMutation.mutate(formData);
  };

  const formErrors = getFormErrors(errors);
  const tabsWithErrors = Object.keys(errors?.country_content || {});
  const hasErrors = formErrors.length > 0 || tabsWithErrors.length > 0;
  const isFormPending =
    (type === "create" && createMutation.isPending) ||
    (type === "edit" && updateMutation.isPending);
  const selectedSites = watch("city") || [];

  useEffect(() => {
    if (type === "edit" && data) {
      setFileUrls({ picture_urls: data?.pictures ?? [] });
      reset({
        ...defaultValues,
        category_id: data.category_id ?? undefined,
        date: data.date ? moment(data.date) : null,
        status: data.status || "active",
        ...toSitesForm(data, labelOf),
      });
    }
  }, [data, type, reset, labelOf]);

  const handlePictureChange = useCallback((list) => {
    setFiles((prev) => ({ ...prev, pictures: list }));
  }, []);

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      const element = document.querySelector(".tox-notifications-container");
      if (element) {
        element.style.display = "none";
      }
    }, 2000);

    return () => clearTimeout(timeoutId);
  }, []);

  if (type === "edit" && isLoading) return <Loader />;
  if (type === "edit" && isError) return <ErrorMessage error={error} />;

  return (
    <FormProvider {...methods}>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-8">
        {/* ================= Countries ================= */}
        <SitePicker options={siteOptions} kind="solution" />

        {/* ================= Same on every country ================= */}
        <div className="bg-card space-y-6 rounded-[28px] border p-6 shadow">
          <div className="space-y-4">
            <Label>Pictures * (same on every country)</Label>
            <FileUpload
              onFileChange={handlePictureChange}
              inputName={"picture"}
              className={cn({ "border-red-500": errors.pictures })}
              initialFiles={[]}
              multiple={true}
              maxFiles={50}
            />

            <div className="grid grid-cols-[repeat(auto-fill,minmax(100px,1fr))] gap-4">
              {fileUrls.picture_urls?.map((src, index) => (
                <div
                  className="bg-accent relative aspect-square w-24 rounded-md"
                  key={src}
                >
                  <Image
                    src={fileUrl(src)}
                    width={200}
                    height={200}
                    className="size-full rounded-[inherit] object-cover"
                    alt={`picture-${index}`}
                    unoptimized
                  />
                  <Button
                    onClick={() =>
                      setFileUrls((prev) => ({
                        ...prev,
                        picture_urls: prev.picture_urls.filter((i) => i !== src),
                      }))
                    }
                    size="icon"
                    className="border-background focus-visible:border-background absolute -top-2 -right-2 size-6 rounded-full border-2 shadow-none"
                    aria-label="Remove image"
                    type="button"
                  >
                    <XIcon className="size-3.5" />
                  </Button>
                </div>
              ))}
            </div>
            {errors?.pictures && (
              <span className="text-xs text-red-500">
                {errors.pictures.message}
              </span>
            )}
          </div>

          <Separator />

          <div className="grid gap-4 md:grid-cols-3">
            {/* category */}
            <div className="space-y-2">
              <Label>Category *</Label>
              <Controller
                control={control}
                name="category_id"
                render={({ field }) => (
                  <CustomCommandMenu
                    data={categories ?? []}
                    labelKey={"Category"}
                    searchPlaceholder="Search category"
                    onChange={field.onChange}
                    value={field.value}
                    isLoading={isCategoryLoading}
                    isError={isCategoryError}
                    error={categoryError}
                  />
                )}
              />
              {errors?.category_id && (
                <span className="text-xs text-red-500">
                  {errors.category_id?.message}
                </span>
              )}
            </div>

            {/* date */}
            <div className="space-y-2">
              <Label htmlFor="date">Date</Label>
              <Controller
                control={control}
                name="date"
                render={({ field }) => (
                  <DatePicker onChange={field.onChange} value={field.value} />
                )}
              />
            </div>

            <StatusField />
          </div>
        </div>

        {/* ================= Content per country ================= */}
        <SiteTabs labelOf={labelOf} path="solutions" kind="solution" />

        {/* errors print */}
        {hasErrors && (
          <Alert variant="destructive" className="rounded-[20px]">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              <div className="mb-2 font-medium">
                Please fix the following errors:
              </div>
              <ul className="list-inside list-disc space-y-1">
                {formErrors.map((err, i) => (
                  <li key={i} className="text-sm">
                    {err}
                  </li>
                ))}
                {tabsWithErrors.map((site) => (
                  <li key={site} className="text-sm">
                    {labelOf(site)} tab: some fields are missing or invalid.
                  </li>
                ))}
              </ul>
            </AlertDescription>
          </Alert>
        )}

        {/* sticky action bar */}
        <div className="bg-card/90 supports-[backdrop-filter]:bg-card/70 sticky bottom-4 z-20 flex items-center justify-between gap-3 rounded-full border px-5 py-3 shadow-lg backdrop-blur">
          <p className="text-muted-foreground truncate text-sm">
            {selectedSites.length
              ? `${selectedSites.length} countr${selectedSites.length === 1 ? "y" : "ies"} · ${type === "edit" ? "editing" : "new solution"}`
              : "Select at least 1 country"}
          </p>
          <Button
            type="submit"
            disabled={isFormPending}
            className="h-10 rounded-full px-6"
          >
            {isFormPending && (
              <LoaderCircleIcon className="-ms-1 animate-spin" size={16} />
            )}
            Submit
          </Button>
        </div>
      </form>
    </FormProvider>
  );
}
