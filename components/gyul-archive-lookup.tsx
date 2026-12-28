"use client";

import { Button } from "@ui-sdk/react/button";
import { Input } from "@ui-sdk/react/input";
import type { ChangeEvent, FormEvent } from "react";
import { useCallback, useState } from "react";

import { normalizeGyulEditionParam } from "@/shared/gyul-archive";
import { useRouter } from "@/shared/i18n/navigation";

export interface GyulArchiveLookupCopy {
  buttonLabel: string;
  inputLabel: string;
  notFound: string;
  placeholder: string;
}

export function GyulArchiveLookup({
  availableEditions,
  copy,
}: {
  availableEditions: readonly string[];
  copy: GyulArchiveLookupCopy;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const normalized = normalizeGyulEditionParam(query);
      if (!(normalized && availableEditions.includes(normalized))) {
        setError(copy.notFound);
        return;
      }
      setError(null);
      router.push(`/store/gyul/${normalized}` as never);
    },
    [availableEditions, copy.notFound, query, router]
  );

  const handleQueryChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      setQuery(event.target.value);
      setError(null);
    },
    []
  );

  return (
    <form
      className="gyul-lookup"
      data-testid="gyul-archive-lookup"
      onSubmit={handleSubmit}
    >
      <div className="gyul-lookup-row">
        <Input
          aria-label={copy.inputLabel}
          autoComplete="off"
          className="gyul-lookup-input store-label"
          data-testid="gyul-lookup-input"
          inputMode="text"
          onChange={handleQueryChange}
          placeholder={copy.placeholder}
          value={query}
        />
        <Button
          className="store-button store-label gyul-lookup-submit"
          data-primary=""
          data-testid="gyul-lookup-submit"
          type="submit"
        >
          {copy.buttonLabel}
        </Button>
      </div>
      {error ? (
        <p className="gyul-lookup-error store-prose" role="alert">
          {error}
        </p>
      ) : null}
    </form>
  );
}
