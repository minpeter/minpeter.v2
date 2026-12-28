"use client";

import { Button } from "@ui-sdk/react/button";
import copyToClipboard from "clipboard-copy";
import { Check, Copy, Download, Share2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

export interface GyulWarrantyActionsCopy {
  copiedHash: string;
  copiedLink: string;
  copyHash: string;
  copyLink: string;
  downloadBack: string;
  downloadFront: string;
  shareLink: string;
  shareTitle: string;
}

export function GyulWarrantyActions({
  backDownload,
  backFilename,
  canonicalUrl,
  copy,
  frontDownload,
  frontFilename,
  sha256,
}: {
  backDownload: string;
  backFilename: string;
  canonicalUrl: string;
  copy: GyulWarrantyActionsCopy;
  frontDownload: string;
  frontFilename: string;
  sha256: string;
}) {
  const [linkCopied, setLinkCopied] = useState(false);
  const [hashCopied, setHashCopied] = useState(false);
  const linkTimerRef = useRef<number | null>(null);
  const hashTimerRef = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (linkTimerRef.current !== null) {
        window.clearTimeout(linkTimerRef.current);
      }
      if (hashTimerRef.current !== null) {
        window.clearTimeout(hashTimerRef.current);
      }
    },
    []
  );

  const handleShareOrCopy = useCallback(async () => {
    const shareUrl =
      typeof window === "undefined" ? canonicalUrl : window.location.href;

    if (
      typeof navigator !== "undefined" &&
      typeof navigator.share === "function"
    ) {
      try {
        await navigator.share({
          title: copy.shareTitle,
          url: shareUrl,
        });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
      }
    }

    await copyToClipboard(shareUrl);
    setLinkCopied(true);
    if (linkTimerRef.current !== null) {
      window.clearTimeout(linkTimerRef.current);
    }
    linkTimerRef.current = window.setTimeout(() => {
      setLinkCopied(false);
    }, 2200);
  }, [canonicalUrl, copy.shareTitle]);

  const handleCopyHash = useCallback(async () => {
    await copyToClipboard(sha256);
    setHashCopied(true);
    if (hashTimerRef.current !== null) {
      window.clearTimeout(hashTimerRef.current);
    }
    hashTimerRef.current = window.setTimeout(() => {
      setHashCopied(false);
    }, 2200);
  }, [sha256]);

  return (
    <div className="gyul-actions" data-testid="gyul-warranty-actions">
      <div className="store-actions">
        <a
          className="store-button store-label gyul-action-btn"
          data-primary=""
          data-testid="gyul-download-front"
          download={frontFilename}
          href={frontDownload}
        >
          <span className="gyul-action-inner">
            <Download aria-hidden="true" className="size-3.5" />
            <span>{copy.downloadFront}</span>
          </span>
        </a>
        <a
          className="store-button store-label gyul-action-btn"
          data-testid="gyul-download-back"
          download={backFilename}
          href={backDownload}
        >
          <span className="gyul-action-inner">
            <Download aria-hidden="true" className="size-3.5" />
            <span>{copy.downloadBack}</span>
          </span>
        </a>
        <Button
          className="store-button store-label gyul-action-btn"
          data-testid="gyul-share-link"
          onClick={handleShareOrCopy}
          type="button"
        >
          <span className="gyul-action-inner">
            {linkCopied ? (
              <Check aria-hidden="true" className="size-3.5" />
            ) : (
              <Share2 aria-hidden="true" className="size-3.5" />
            )}
            <span>{linkCopied ? copy.copiedLink : copy.copyLink}</span>
          </span>
        </Button>
      </div>

      <Button
        className="gyul-hash-copy store-label"
        data-testid="gyul-copy-hash"
        onClick={handleCopyHash}
        type="button"
      >
        {hashCopied ? (
          <Check aria-hidden="true" className="size-3" />
        ) : (
          <Copy aria-hidden="true" className="size-3" />
        )}
        <span>{hashCopied ? copy.copiedHash : copy.copyHash}</span>
      </Button>
    </div>
  );
}
