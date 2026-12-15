import { Icon } from "@/components/icons";
import { type StripeStatus, stripeModeLabel } from "@/lib/finance";

/** One line that says whether Stripe is connected, in which mode, and whether webhooks can be verified. */
export function StripeStrip({ stripe }: { stripe: StripeStatus }) {
  if (!stripe.connected) {
    return (
      <div className="warn-strip mb16">
        <Icon name="alert" size="sm" />
        <span>
          Stripe isn't connected yet, so the website is still using the demonstration card form and no real payments are taken. Add <code>STRIPE_SECRET_KEY</code> and <code>STRIPE_WEBHOOK_SECRET</code> to the backend settings to go live.
        </span>
      </div>
    );
  }
  if (!stripe.webhookSecretSet) {
    return (
      <div className="warn-strip mb16">
        <Icon name="alert" size="sm" />
        <span>
          Stripe is connected ({stripeModeLabel(stripe)}), but <code>STRIPE_WEBHOOK_SECRET</code> isn't set. Orders can't be confirmed until the webhook is added in Stripe and its signing secret is saved in the backend settings.
        </span>
      </div>
    );
  }
  return (
    <div className="ok-strip mb16">
      <Icon name="shield" size="sm" />
      <span>
        Stripe is connected ({stripeModeLabel(stripe)}). Orders are confirmed only by Stripe's signed webhooks, never by what the customer's browser reports.
      </span>
    </div>
  );
}
