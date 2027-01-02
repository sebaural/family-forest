"use client";

import { TRPCClientError } from "@trpc/client";
import { format } from "date-fns";
import { useRef, useState } from "react";
import { SettingsLoading, SettingsSection } from "@/components/settings/shared";
import { Spinner } from "@/components/ui/Spinner";
import { ThemeChoiceField } from "@/components/ui/ThemeToggle";
import { errorText, inputClass, mutedText, primaryButton, secondaryButton } from "@/components/ui/styles";
import { UserAvatar } from "@/components/user/UserAvatar";
import { fromDateInputValue, toDateInputValue } from "@/lib/member-format";
import { isPhotoContentType, PHOTO_MAX_BYTES } from "@/lib/photo";
import { getErrorMessage } from "@/lib/trpc-error";
import { uploadFile } from "@/lib/upload";
import { trpc } from "@/trpc/client";
import type { RouterOutputs } from "@/trpc/types";

type Me = RouterOutputs["users"]["me"];

function useProfileRefresh() {
  const utils = trpc.useUtils();
  // The nav, activity entries and trees read these, so they update without a reload.
  return () =>
    Promise.all([
      utils.users.me.invalidate(),
      utils.activity.list.invalidate(),
      utils.members.invalidate(),
      utils.trees.invalidate(),
    ]);
}

function AvatarField({ me }: { me: Me }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const refresh = useProfileRefresh();
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const signUpload = trpc.users.avatarUploadUrl.useMutation();
  const update = trpc.users.updateProfile.useMutation({ onSuccess: refresh });

  const busy = progress !== null || update.isPending;

  const handleFile = async (file: File) => {
    setError(null);
    if (!isPhotoContentType(file.type)) return setError("Choose a JPEG, PNG or WebP image.");
    if (file.size > PHOTO_MAX_BYTES) return setError("Pictures must be 5 MB or smaller.");

    setProgress(0);
    try {
      const { uploadUrl, publicUrl } = await signUpload.mutateAsync({
        contentType: file.type,
        size: file.size,
      });
      await uploadFile(uploadUrl, file, setProgress);
      setProgress(null);
      await update.mutateAsync({ avatarUrl: publicUrl });
    } catch (err) {
      setError(
        err instanceof TRPCClientError
          ? getErrorMessage(err)
          : err instanceof Error
            ? err.message
            : "Upload failed. Please try again.",
      );
    } finally {
      setProgress(null);
    }
  };

  return (
    <div
      onDragOver={(event) => {
        event.preventDefault();
        if (!busy) setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        const file = event.dataTransfer.files[0];
        if (file && !busy) void handleFile(file);
      }}
      className={`-m-2 flex items-center gap-4 rounded-lg p-2 ${
        dragging ? "bg-emerald-50 ring-2 ring-emerald-500 dark:bg-emerald-950" : ""
      }`}
    >
      <UserAvatar name={me.name} email={me.email} src={me.avatar} size="lg" />
      <div className="min-w-0 space-y-2">
        <span className="block text-sm font-medium">Profile photo</span>
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            tabIndex={-1}
            aria-hidden
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) void handleFile(file);
            }}
          />
          <button type="button" disabled={busy} onClick={() => inputRef.current?.click()} className={secondaryButton}>
            {busy && <Spinner />}
            {update.isPending && progress === null ? "Saving…" : "Upload photo"}
          </button>
          {me.hasUploadedAvatar && !busy && (
            <button
              type="button"
              onClick={() => {
                setError(null);
                update.mutate({ avatarUrl: null }, { onError: (err) => setError(getErrorMessage(err)) });
              }}
              className="text-sm text-red-700 hover:underline dark:text-red-400"
            >
              Remove
            </button>
          )}
        </div>
        {progress !== null ? (
          <div
            role="progressbar"
            aria-label="Upload progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progress * 100)}
            className="h-1.5 w-48 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-800"
          >
            <div className="h-full bg-emerald-600 transition-[width]" style={{ width: `${Math.round(progress * 100)}%` }} />
          </div>
        ) : (
          <p className={`text-xs ${mutedText}`}>
            JPEG, PNG or WebP, up to 5 MB. You can also drop a file here. It&apos;s cropped to a square.
          </p>
        )}
        {error && (
          <p role="alert" className={errorText}>
            {error}
          </p>
        )}
      </div>
    </div>
  );
}

type DetailsForm = Record<"firstName" | "middleName" | "lastName" | "birthDate" | "gender" | "birthPlace" | "bio", string>;

function toDetailsForm(me: Me): DetailsForm {
  return {
    firstName: me.firstName,
    middleName: me.middleName ?? "",
    lastName: me.lastName,
    birthDate: toDateInputValue(me.birthDate),
    gender: me.gender ?? "",
    birthPlace: me.birthPlace ?? "",
    bio: me.bio ?? "",
  };
}

function DetailsForm({ me }: { me: Me }) {
  const refresh = useProfileRefresh();
  const [values, setValues] = useState(() => toDetailsForm(me));
  const [saved, setSaved] = useState(false);
  const update = trpc.users.updateProfile.useMutation({
    onSuccess: async () => {
      await refresh();
      setSaved(true);
    },
  });

  const current = toDetailsForm(me);
  const changed = (key: keyof DetailsForm) => values[key].trim() !== current[key].trim();
  const dirty = (Object.keys(values) as (keyof DetailsForm)[]).some(changed);
  const field = (key: keyof DetailsForm) => ({
    value: values[key],
    onChange: (event: { target: { value: string } }) => {
      const { value } = event.target;
      setSaved(false);
      setValues((old) => ({ ...old, [key]: value }));
    },
    className: inputClass,
  });

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        // Only what changed is sent, so other edits made in a tree aren't undone.
        update.mutate({
          firstName: changed("firstName") ? values.firstName : undefined,
          middleName: changed("middleName") ? values.middleName.trim() || null : undefined,
          lastName: changed("lastName") ? values.lastName : undefined,
          birthDate: changed("birthDate")
            ? values.birthDate
              ? fromDateInputValue(values.birthDate)
              : null
            : undefined,
          gender: changed("gender") ? (values.gender as "MALE" | "FEMALE" | "") || null : undefined,
          birthPlace: changed("birthPlace") ? values.birthPlace.trim() || null : undefined,
          bio: changed("bio") ? values.bio.trim() || null : undefined,
        });
      }}
    >
      <div className="grid gap-4 sm:grid-cols-3">
        <label className="block space-y-1">
          <span className="text-sm font-medium">First name</span>
          <input {...field("firstName")} required maxLength={100} autoComplete="given-name" />
        </label>
        <label className="block space-y-1">
          <span className="text-sm font-medium">Middle name</span>
          <input {...field("middleName")} placeholder="Optional" maxLength={100} autoComplete="additional-name" />
        </label>
        <label className="block space-y-1">
          <span className="text-sm font-medium">Last name</span>
          {/* Older accounts may have none; that doesn't stop them saving other details. */}
          <input
            {...field("lastName")}
            required={current.lastName !== ""}
            maxLength={100}
            autoComplete="family-name"
          />
        </label>
      </div>
      <label className="block space-y-1">
        <span className="text-sm font-medium">Email</span>
        <input value={me.email} readOnly aria-describedby="email-note" className={`${inputClass} bg-gray-50 dark:bg-gray-950`} />
        <span id="email-note" className={`block text-xs ${mutedText}`}>
          Your email is tied to how you sign in and can&apos;t be changed here.
        </span>
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block space-y-1">
          <span className="text-sm font-medium">Date of birth</span>
          <input type="date" {...field("birthDate")} max={format(new Date(), "yyyy-MM-dd")} autoComplete="bday" />
        </label>
        <label className="block space-y-1">
          <span className="text-sm font-medium">Gender</span>
          <select {...field("gender")}>
            <option value="">Not set</option>
            <option value="MALE">Male</option>
            <option value="FEMALE">Female</option>
          </select>
        </label>
      </div>
      <label className="block space-y-1">
        <span className="text-sm font-medium">Birthplace</span>
        <input {...field("birthPlace")} maxLength={200} />
      </label>
      <label className="block space-y-1">
        <span className="text-sm font-medium">Bio</span>
        <textarea {...field("bio")} rows={4} maxLength={2000} />
      </label>
      <div className="flex items-center gap-3">
        <button type="submit" disabled={update.isPending || !dirty} className={primaryButton}>
          {update.isPending && <Spinner />}
          Save
        </button>
        <span role="status" className={mutedText}>
          {saved ? "Saved." : ""}
        </span>
      </div>
      {update.error && (
        <p role="alert" className={errorText}>
          {getErrorMessage(update.error)}
        </p>
      )}
    </form>
  );
}

/** Photo and details in one form, for editing your own profile from a tree. */
export function ProfileForm() {
  const me = trpc.users.me.useQuery();
  if (!me.data) return me.error ? <p className={errorText}>{getErrorMessage(me.error)}</p> : <SettingsLoading />;
  return (
    <div className="space-y-6">
      <AvatarField me={me.data} />
      <DetailsForm me={me.data} />
    </div>
  );
}

export function ProfileSettings() {
  const me = trpc.users.me.useQuery();
  if (!me.data) return me.error ? <p className={errorText}>{getErrorMessage(me.error)}</p> : <SettingsLoading />;
  return (
    <div className="space-y-6">
      <SettingsSection
        legend="Profile photo"
        description="Shown in the header and next to your changes in the activity log, which the tree's Owner can see."
      >
        <AvatarField me={me.data} />
      </SettingsSection>
      <SettingsSection
        legend="Profile"
        description="Saved to your profile and to your own person in the family trees you belong to, where relatives can see it."
      >
        <DetailsForm me={me.data} />
      </SettingsSection>
      <SettingsSection legend="Appearance" description="System follows your device's light or dark setting.">
        <ThemeChoiceField />
      </SettingsSection>
    </div>
  );
}
