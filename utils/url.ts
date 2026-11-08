export function safeHttpUrl(value: string | null | undefined): string | undefined {
    if (!value) {
        return undefined;
    }
    try {
        const url = new URL(value);
        return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : undefined;
    } catch {
        return undefined;
    }
}

export function tosdrImageUrl(value: string | null | undefined): string | undefined {
    const safe = safeHttpUrl(value);
    if (!safe) {
        return undefined;
    }
    const { protocol, hostname } = new URL(safe);
    return protocol === 'https:' && (hostname === 'tosdr.org' || hostname.endsWith('.tosdr.org'))
        ? safe
        : undefined;
}

export function normalizeHost(value: string): string {
    const trimmed = value.trim();
    if (!trimmed) {
        return '';
    }
    try {
        return new URL(trimmed.includes('://') ? trimmed : `https://${trimmed}`).host;
    } catch {
        return '';
    }
}

export const REQUEST_TIMEOUT_MS = 15_000;
