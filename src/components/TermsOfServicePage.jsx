import LegalPageLayout from './LegalPageLayout';

const SECTIONS = [
  { id: 'eligibility', label: '1. User Eligibility & Accounts' },
  { id: 'customer', label: '2. Customer Responsibilities' },
  { id: 'restaurant', label: '3. Restaurant Partner Responsibilities' },
  { id: 'delivery', label: '4. Delivery Partner Responsibilities' },
  { id: 'ordering', label: '5. Food Ordering & Delivery' },
  { id: 'payments', label: '6. Payment Terms' },
  { id: 'cancellations', label: '7. Cancellation & Refund Policies' },
  { id: 'prohibited', label: '8. Prohibited Activities' },
  { id: 'suspension', label: '9. Account Suspension & Termination' },
  { id: 'availability', label: '10. Service Availability' },
  { id: 'liability', label: '11. Limitation of Liability' },
  { id: 'contact', label: '12. Contact Information' },
];

export default function TermsOfServicePage() {
  return (
    <LegalPageLayout
      title="Terms of Service"
      subtitle="The rules and responsibilities governing customers, partner kitchens, and delivery partners using CHEFNAVI."
      metaDescription="CHEFNAVI Terms of Service covering account eligibility, ordering, delivery OTP handoff, partner obligations, payments, and support."
      lastUpdated="December 28, 2026"
      badgeText="Terms & Conditions"
      alternateLink={{ to: '/privacy-policy', label: 'Privacy Policy' }}
      sections={SECTIONS}
    >
      <section id="eligibility" className="legal-section-block">
        <h2>1. User Eligibility &amp; Account Responsibilities</h2>
        <p>
          By accessing or using CHEFNAVI, you agree to provide accurate registration information, keep
          your login credentials and OTP codes confidential, and use the platform only for lawful food
          ordering, kitchen management, or delivery operations. You are responsible for all activity
          occurring under your authenticated session.
        </p>
      </section>

      <section id="customer" className="legal-section-block">
        <h2>2. Customer Responsibilities</h2>
        <p>
          Customers must provide an accurate delivery address, reachable phone number, and pinned
          delivery entrance within supported Tamil Nadu service areas. At delivery handoff, customers
          must share the 4-digit Delivery OTP shown on their tracking screen only upon receiving their
          order.
        </p>
      </section>

      <section id="restaurant" className="legal-section-block">
        <h2>3. Restaurant Partner Responsibilities</h2>
        <p>
          Partner kitchens are responsible for maintaining accurate menu listings, pricing, stock
          availability, operating hours, accurate pickup entrance coordinates, and applicable food
          safety and FSSAI compliance. Kitchens must prepare accepted orders promptly and verify rider
          pickup using the assigned pickup code.
        </p>
      </section>

      <section id="delivery" className="legal-section-block">
        <h2>4. Delivery Partner Responsibilities</h2>
        <p>
          Delivery partners must maintain valid vehicle and contact details, operate safely, keep GPS
          location accurate while online on active deliveries, collect food using the restaurant pickup
          OTP, and complete doorstep delivery only after verifying the customer&apos;s 4-digit Delivery OTP.
        </p>
      </section>

      <section id="ordering" className="legal-section-block">
        <h2>5. Food Ordering &amp; Delivery</h2>
        <p>
          Orders are placed per kitchen and are subject to kitchen acceptance, item availability, and
          serviceability from the kitchen&apos;s pickup location to your pinned delivery entrance. Estimated
          delivery times and route ETAs are provided for convenience and may vary due to kitchen load,
          traffic, or weather conditions.
        </p>
      </section>

      <section id="payments" className="legal-section-block">
        <h2>6. Payment Terms</h2>
        <p>
          CHEFNAVI supports Cash on Delivery (COD) and online payment options (processed via Razorpay
          where enabled). All prices, taxes, delivery charges, and eligible promo discounts are
          calculated and displayed prior to order confirmation.
        </p>
      </section>

      <section id="cancellations" className="legal-section-block">
        <h2>7. Cancellation &amp; Refund Policies</h2>
        <p>
          Orders that are rejected by a kitchen or fail verification prior to preparation are cancelled
          automatically. For eligible online-paid cancellations or disputed deliveries, refund status is
          tracked through our payment reconciliation workflow. Specific cancellation windows and refund
          settlement timelines are subject to CHEFNAVI&apos;s operational review and payment provider
          processing times.
        </p>
      </section>

      <section id="prohibited" className="legal-section-block">
        <h2>8. Prohibited Activities</h2>
        <p>Users may not:</p>
        <ul>
          <li>Attempt unauthorized access to customer, kitchen, delivery, or admin accounts.</li>
          <li>Manipulate order totals, promo codes, GPS telemetry, or OTP verification flows.</li>
          <li>Submit false orders, abusive content, or executable/malicious uploads.</li>
          <li>Scrape, overload, or disrupt CHEFNAVI APIs or third-party mapping services.</li>
        </ul>
      </section>

      <section id="suspension" className="legal-section-block">
        <h2>9. Account Suspension &amp; Termination</h2>
        <p>
          CHEFNAVI reserves the right to suspend or deactivate customer, restaurant partner, or delivery
          partner accounts that violate these Terms, fail verification, or engage in fraudulent or
          unsafe conduct.
        </p>
      </section>

      <section id="availability" className="legal-section-block">
        <h2>10. Service Availability</h2>
        <p>
          We strive to keep CHEFNAVI available continuously, but uninterrupted access is not guaranteed.
          Features may be temporarily unavailable during maintenance, third-party map/payment outages,
          or kitchen closures.
        </p>
      </section>

      <section id="liability" className="legal-section-block">
        <h2>11. Limitation of Liability</h2>
        <p>
          To the maximum extent permitted by applicable law, CHEFNAVI is not liable for indirect,
          incidental, or consequential damages arising from service interruptions, third-party provider
          outages, or inaccurate user-supplied addresses or coordinates.
        </p>
      </section>

      <section id="contact" className="legal-section-block">
        <h2>12. Contact Information</h2>
        <p>For questions regarding these Terms of Service, order support, or partner inquiries, contact:</p>
        <ul>
          <li><strong>Platform:</strong> CHEFNAVI</li>
          <li><strong>Email:</strong> support@chefnavi.app</li>
          <li><strong>Phone / WhatsApp:</strong> +91 63790 52630</li>
        </ul>
      </section>
    </LegalPageLayout>
  );
}
