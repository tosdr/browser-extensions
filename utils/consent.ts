import { storage } from '#imports';
import { browser } from 'wxt/browser';

export const CONSENT_VERSION = 1;

export type ConsentChoice = 'full' | 'reduced';

export interface StoredConsent {
    consentVersion: number;
    choice: ConsentChoice;
    decidedAt: string;
}

export const consentItem = storage.defineItem<StoredConsent | null>('local:consent', {
    fallback: null,
});

const BROWSING_ACTIVITY = 'browsingActivity';

export interface ConsentState {
    decided: boolean;
    browsingActivity: boolean;
    builtIn: boolean;
}

export function consentRequiredForBrowser(): boolean {
    return import.meta.env.FIREFOX;
}

type PermissionsWithDataCollection = { data_collection?: string[] };

async function getBuiltInDataCollection(): Promise<string[] | null> {
    try {
        const all = (await browser.permissions.getAll()) as PermissionsWithDataCollection;
        return Array.isArray(all.data_collection) ? all.data_collection : null;
    } catch {
        return null;
    }
}

export async function getConsentState(): Promise<ConsentState> {
    if (!consentRequiredForBrowser()) {
        return { decided: true, browsingActivity: true, builtIn: false };
    }

    const [stored, builtInGranted] = await Promise.all([
        consentItem.getValue(),
        getBuiltInDataCollection(),
    ]);
    const storedCurrent = stored !== null && stored.consentVersion >= CONSENT_VERSION;

    if (builtInGranted !== null) {
        const granted = builtInGranted.includes(BROWSING_ACTIVITY);
        return { decided: granted || storedCurrent, browsingActivity: granted, builtIn: true };
    }

    return {
        decided: storedCurrent,
        browsingActivity: storedCurrent && stored.choice === 'full',
        builtIn: false,
    };
}

export async function saveConsentChoice(
    choice: ConsentChoice,
    builtIn: boolean
): Promise<ConsentChoice> {
    let effective = choice;
    if (builtIn) {
        const request = { data_collection: [BROWSING_ACTIVITY] } as unknown as Parameters<
            typeof browser.permissions.request
        >[0];
        if (choice === 'full') {
            const granted = await browser.permissions.request(request).catch((error: unknown) => {
                console.error('permissions.request failed', error);
                return false;
            });
            effective = granted ? 'full' : 'reduced';
        } else {
            await browser.permissions.remove(request).catch(() => false);
        }
    }
    await consentItem.setValue({
        consentVersion: CONSENT_VERSION,
        choice: effective,
        decidedAt: new Date().toISOString(),
    });
    return effective;
}

export const CONSENT_PAGE_PATH = '/consent.html';

export async function openConsentPage(): Promise<void> {
    await browser.tabs.create({ url: browser.runtime.getURL(CONSENT_PAGE_PATH), active: true });
}

export class ConsentRequiredError extends Error {
    constructor(public readonly purpose: NetworkPurpose) {
        super(
            purpose === 'browsing'
                ? 'Sending visited sites to ToS;DR is turned off.'
                : 'Waiting for your data collection choice.'
        );
        this.name = 'ConsentRequiredError';
    }
}

export type NetworkPurpose = 'database' | 'browsing';

export async function isNetworkAllowed(purpose: NetworkPurpose): Promise<boolean> {
    const state = await getConsentState();
    return purpose === 'database' ? state.decided : state.browsingActivity;
}

export async function consentedFetch(
    purpose: NetworkPurpose,
    url: string,
    init?: RequestInit
): Promise<Response> {
    if (!(await isNetworkAllowed(purpose))) {
        throw new ConsentRequiredError(purpose);
    }
    return fetch(url, init);
}
