import styles from "./PaymentMethodPanel.module.css";

export type PaymentMethodType = "card" | "paypal";

export interface PaymentCardDetails {
  cardholderName: string;
  cardNumber: string;
  expiryDate: string;
  securityCode: string;
}

export interface PaymentMethodPanelProps {
  method: PaymentMethodType;
  cardDetails: PaymentCardDetails;
  disclaimerText?: string;
  onChangeMethod: (method: PaymentMethodType) => void;
  onChangeCardField: <K extends keyof PaymentCardDetails>(
    field: K,
    value: PaymentCardDetails[K]
  ) => void;
}

export function PaymentMethodPanel({
  method,
  cardDetails,
  disclaimerText = "By selecting “Pay securely”, you confirm that the booking details and conditions are correct. This preview does not process payments or store card information.",
  onChangeMethod,
  onChangeCardField,
}: PaymentMethodPanelProps) {
  return (
    <div className={styles.panel}>
      <h2>Payment method</h2>
      <p className={styles.muted}>
        Choose how you would like to pay. Payment is illustrative in this
        prototype.
      </p>

      <button
        type="button"
        aria-pressed={method === "card"}
        className={[styles.option, method === "card" ? styles.selected : ""]
          .filter(Boolean)
          .join(" ")}
        onClick={() => onChangeMethod("card")}
      >
        <input
          type="radio"
          name="payment-method"
          checked={method === "card"}
          readOnly
          tabIndex={-1}
        />
        <div className={styles.body}>
          <strong>Credit or debit card</strong>
          <p>Visa · Mastercard</p>
        </div>
        <span className={styles.pill}>Recommended</span>
      </button>

      {method === "card" ? (
        <div className={styles.fieldGrid}>
          <div className={`${styles.field} ${styles.full}`}>
            <label htmlFor="cardholder-name">CARDHOLDER NAME</label>
            <input
              id="cardholder-name"
              placeholder="Name on card"
              value={cardDetails.cardholderName}
              onChange={(e) =>
                onChangeCardField("cardholderName", e.target.value)
              }
            />
          </div>

          <div className={`${styles.field} ${styles.full}`}>
            <label htmlFor="card-number">CARD NUMBER</label>
            <input
              id="card-number"
              placeholder="•••• •••• •••• ••••"
              value={cardDetails.cardNumber}
              onChange={(e) => onChangeCardField("cardNumber", e.target.value)}
            />
          </div>

          <div className={styles.field}>
            <label htmlFor="card-expiry">EXPIRY DATE</label>
            <input
              id="card-expiry"
              placeholder="MM / YY"
              value={cardDetails.expiryDate}
              onChange={(e) => onChangeCardField("expiryDate", e.target.value)}
            />
          </div>

          <div className={styles.field}>
            <label htmlFor="card-cvc">SECURITY CODE</label>
            <input
              id="card-cvc"
              placeholder="CVC"
              value={cardDetails.securityCode}
              onChange={(e) =>
                onChangeCardField("securityCode", e.target.value)
              }
            />
          </div>
        </div>
      ) : null}

      <button
        type="button"
        aria-pressed={method === "paypal"}
        className={[styles.option, method === "paypal" ? styles.selected : ""]
          .filter(Boolean)
          .join(" ")}
        onClick={() => onChangeMethod("paypal")}
      >
        <input
          type="radio"
          name="payment-method"
          checked={method === "paypal"}
          readOnly
          tabIndex={-1}
        />
        <div className={styles.body}>
          <strong>PayPal</strong>
          <p>Continue to PayPal to complete payment.</p>
        </div>
      </button>

      <div className={styles.note}>{disclaimerText}</div>
    </div>
  );
}
