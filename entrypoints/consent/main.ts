import '@/assets/base.css';
import './style.css';
import {
    type ConsentChoice,
    type ConsentState,
    getConsentState,
    saveConsentChoice,
} from '@/utils/consent';
import { t } from '@/utils/i18n';
import { applyStoredTheme } from '@/utils/theme';

function el<K extends keyof HTMLElementTagNameMap>(
    tag: K,
    options: { className?: string; text?: string } = {},
    ...children: Node[]
): HTMLElementTagNameMap[K] {
    const node = document.createElement(tag);
    if (options.className) {
        node.className = options.className;
    }
    if (options.text !== undefined) {
        node.textContent = options.text;
    }
    node.append(...children);
    return node;
}

function card(heading: string, ...body: Node[]): HTMLElement {
    return el('section', { className: 'card' }, el('h2', { text: heading }), ...body);
}

function render(root: HTMLElement, state: ConsentState): void {
    document.title = t('consentPageTitle');

    const logo = el('img');
    logo.src = '/icon/128.png';
    logo.alt = '';

    const status = el('p', { className: 'status' });
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    if (state.decided) {
        status.textContent = t(
            state.browsingActivity ? 'consentCurrentFull' : 'consentCurrentReduced'
        );
    }

    const accept = el('button', { className: 'choice', text: t('consentAccept') });
    const decline = el('button', { className: 'choice', text: t('consentDecline') });
    accept.type = 'button';
    decline.type = 'button';

    const choose = async (choice: ConsentChoice) => {
        accept.disabled = true;
        decline.disabled = true;
        try {
            const effective = await saveConsentChoice(choice, state.builtIn);
            status.textContent = t(
                effective === 'full'
                    ? 'consentSavedFull'
                    : choice === 'full'
                      ? 'consentSavedReducedDenied'
                      : 'consentSavedReduced'
            );
        } catch (error) {
            console.error('Saving consent failed', error);
            status.textContent = t('consentSaveFailed');
        } finally {
            accept.disabled = false;
            decline.disabled = false;
        }
    };
    // Called directly from the click so Firefox treats permissions.request as user-activated.
    accept.addEventListener('click', () => void choose('full'));
    decline.addEventListener('click', () => void choose('reduced'));

    const choiceCard = card(
        t('consentChoiceHeading'),
        el(
            'ul',
            {},
            el('li', { text: t('consentAcceptExplain') }),
            el('li', { text: t('consentDeclineExplain') })
        ),
        el('p', { className: 'muted', text: t('consentChangeLater') })
    );
    if (state.builtIn) {
        choiceCard.append(el('p', { className: 'muted', text: t('consentFirefoxConfirm') }));
    }
    choiceCard.append(el('div', { className: 'choices' }, accept, decline), status);

    root.replaceChildren(
        el('header', { className: 'consent-header' }, logo, el('h1', { text: t('consentHeading') })),
        el('p', { className: 'intro', text: t('consentIntro') }),
        card(t('consentAlwaysHeading'), el('p', { text: t('consentAlwaysBody') })),
        card(t('consentOptionalHeading'), el('p', { text: t('consentOptionalBody') })),
        card(
            t('consentWhereHeading'),
            el('p', { text: t('consentWhereBody') }),
            el('p', { text: t('consentNoTelemetry') })
        ),
        choiceCard
    );
}

async function main(): Promise<void> {
    await applyStoredTheme();
    const root = document.getElementById('root');
    if (!root) {
        return;
    }
    render(root, await getConsentState());
}

void main();
