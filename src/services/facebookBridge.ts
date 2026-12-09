/**
 * Privacy-safe Facebook Share bridge (no tracking SDKs or OAuth tokens required).
 * Opens Facebook's native Share Dialog with the player's TwoWords achievement or crew invite.
 */
export function shareToFacebook(quote: string, shareUrl = window.location.href): void {
  const params = new URLSearchParams({
    u: shareUrl,
    quote,
  });
  const fbUrl = `https://www.facebook.com/sharer/sharer.php?${params.toString()}`;
  window.open(fbUrl, '_blank', 'noopener,noreferrer,width=600,height=520');
}
