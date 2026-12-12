import { Fragment } from "react";
import { Check } from "lucide-react";
import { Link } from "react-router-dom";
import type { CheckoutStepItem } from "../../layout/layout.types";
import styles from "./CheckoutStepper.module.css";

export interface CheckoutStepperProps {
  steps: readonly CheckoutStepItem[];
  currentStep: number;
}

export function CheckoutStepper({ steps, currentStep }: CheckoutStepperProps) {
  return (
    <nav className={styles.progress} aria-label="Checkout progress">
      {steps.map((step, index) => {
        const isDone = step.stepNumber < currentStep;
        const isActive = step.stepNumber === currentStep;
        const stepClass = [
          styles.step,
          isActive ? styles.active : "",
          isDone ? styles.done : "",
        ]
          .filter(Boolean)
          .join(" ");

        const content = (
          <>
            <span className={styles.num}>
              {isDone ? (
                <Check size={12} strokeWidth={2.8} aria-hidden="true" />
              ) : (
                step.stepNumber
              )}
            </span>
            <span>{step.label}</span>
          </>
        );

        return (
          <Fragment key={step.stepNumber}>
            {index > 0 ? <div className={styles.connector} /> : null}
            {isDone && step.to ? (
              <Link to={step.to} className={stepClass}>
                {content}
              </Link>
            ) : (
              <div
                className={stepClass}
                aria-current={isActive ? "step" : undefined}
              >
                {content}
              </div>
            )}
          </Fragment>
        );
      })}
    </nav>
  );
}
