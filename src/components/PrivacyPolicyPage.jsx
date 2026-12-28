import LegalPageLayout from './LegalPageLayout';

const SECTIONS = [
  { id: 'collection', label: '1. Personal Information Collection' },
  { id: 'google-oauth', label: '2. Google OAuth Authentication' },
  { id: 'registration', label: '3. Customer Registration & Login' },
  { id: 'email-phone', label: '4. Email & Phone Collection' },
  { id: 'location', label: '5. Location & Delivery Addresses' },
  { id: 'orders', label: '6. Order History' },
  { id: 'cookies', label: '7. Cookies & Session Management' },
  { id: 'security', label: '8. Data Storage & Security' },
  { id: 'third-party', label: '9. Third-Party Services' },
  { id: 'retention', label: '10. Data Retention & Deletion' },
  { id: 'rights', label: '11. User Privacy Rights' },
  { id: 'deletion', label: '12. Account Deletion Requests' },
  { id: 'updates', label: '13. Privacy Policy Updates' },
  { id: 'contact', label: '14. Contact Information' },
];

export default function PrivacyPolicyPage() {
  return (
    <LegalPageLayout
      title="Privacy Policy"
      subtitle="How CHEFNAVI collects, uses, protects, and manages your personal information across our web platform and delivery services."
      metaDescription="CHEFNAVI Privacy Policy covering Google OAuth authentication, personal data, location pins, cookies, security, and deletion requests."
      lastUpdated="December 28, 2026"
      badgeText="Legal & Privacy"
      alternateLink={{ to: '/terms-of-service', label: 'Terms of Service' }}
      sections={SECTIONS}
    >
      <section id="collection" className="legal-section-block">
        <h2>1. Personal Information Collection</h2>
        <p>
          CHEFNAVI collects only the information necessary to provide food discovery, order placement,
          kitchen preparation, and doorstep delivery across supported Tamil Nadu service areas. Depending
          on your role (Customer, Restaurant Partner, or Delivery Partner), this may include your name,
          email address, phone number, delivery or pickup address, geographic coordinates, and order details.
        </p>
      </section>

      <section id="google-oauth" className="legal-section-block">
        <h2>2. Google OAuth Authentication</h2>
        <p>
          When you sign in with Google using Google Identity Services, CHEFNAVI receives a signed Google
          ID token. Our server verifies the token signature, audience, and verified email status, and
          stores only your Google account identifier (<code>googleId</code>), email address, and display
          name to create or link your customer account. CHEFNAVI does not request access to your Gmail,
          Google Drive, contacts, or other Google account data, and does not store raw Google OAuth tokens.
        </p>
      </section>

      <section id="registration" className="legal-section-block">
        <h2>3. Customer Registration &amp; Login</h2>
        <p>
          When you register directly with an email and password, we store your name, email address,
          optional phone number, optional default delivery address, and a cryptographic password hash.
          We also support email OTP sign-in for customer verification and require multi-factor email OTP
          verification for administrator accounts.
        </p>
      </section>

      <section id="email-phone" className="legal-section-block">
        <h2>4. Email &amp; Phone Number Collection</h2>
        <p>
          Your email address is used for account identification, sign-in verification, OTP delivery, and
          essential account or order communications. Your phone number is used during checkout and active
          delivery so partner kitchens or assigned delivery riders can coordinate doorstep handoff.
        </p>
      </section>

      <section id="location" className="legal-section-block">
        <h2>5. Location &amp; Delivery Address Information</h2>
        <p>
          During checkout or profile setup, you may search Tamil Nadu addresses, use browser geolocation
          (with your explicit browser permission), or pin your exact delivery entrance on the map. We store
          your delivery address text and coordinates (<code>[longitude, latitude]</code>) to calculate
          delivery distance and guide your assigned rider. Online delivery partners share live GPS
          coordinates during active deliveries for order tracking.
        </p>
      </section>

      <section id="orders" className="legal-section-block">
        <h2>6. Order History</h2>
        <p>
          CHEFNAVI retains records of your placed orders, including ordered dishes, quantities, pricing,
          applied promo codes, payment method (Cash on Delivery or online payment via Razorpay where
          enabled), delivery status timeline, and 4-digit OTP handoff verification status.
        </p>
      </section>

      <section id="cookies" className="legal-section-block">
        <h2>7. Cookies &amp; Session Management</h2>
        <p>
          CHEFNAVI uses essential HTTP-only session cookies (<code>cn_session</code> and{' '}
          <code>cn_refresh</code>) with <code>SameSite=Lax</code> and secure flags in production to keep
          you signed in (up to 7 days for customers and partners, or 8 hours for administrators). Guest
          order tracking uses an HTTP-only tracking token cookie (<code>cn_guest_</code>) where
          applicable. Your browser&apos;s <code>localStorage</code> is used solely for local cart items
          and light/dark theme preferences.
        </p>
      </section>

      <section id="security" className="legal-section-block">
        <h2>8. Data Storage &amp; Security</h2>
        <p>
          Account passwords are hashed using <code>bcrypt</code> before storage and are never returned in
          API responses. Where configured, sensitive personal data fields in MongoDB are protected using
          AES-256-GCM field-level encryption with keyed HMAC blind indexes for lookup. All production
          traffic is served over HTTPS with security headers enabled.
        </p>
      </section>

      <section id="third-party" className="legal-section-block">
        <h2>9. Third-Party Services</h2>
        <p>CHEFNAVI integrates the following third-party services strictly to operate core platform features:</p>
        <ul>
          <li><strong>Google Identity Services:</strong> Customer sign-in via Google OAuth.</li>
          <li><strong>OpenStreetMap, MapLibre GL JS, Nominatim, Overpass &amp; OSRM:</strong> Interactive map rendering, address search, reverse geocoding, and road routing.</li>
          <li><strong>Razorpay:</strong> Online checkout processing when online payment is selected (without storing raw card or UPI credentials on CHEFNAVI servers).</li>
          <li><strong>MongoDB Atlas &amp; Vercel:</strong> Database storage and web application hosting.</li>
          <li><strong>SMTP Email Provider:</strong> Delivery of email verification codes and administrative MFA OTPs.</li>
        </ul>
      </section>

      <section id="retention" className="legal-section-block">
        <h2>10. Data Retention &amp; Deletion</h2>
        <p>
          We retain your account profile and order history while your account remains active or as needed
          to provide order tracking, support, and applicable accounting or legal recordkeeping. Session
          tokens expire automatically at the end of their validity window or upon sign-out.
        </p>
      </section>

      <section id="rights" className="legal-section-block">
        <h2>11. User Privacy Rights</h2>
        <p>
          You may view and update your saved profile details and addresses from your account profile,
          sign out of active sessions (including signing out across all devices), or request correction
          or deletion of your personal information.
        </p>
      </section>

      <section id="deletion" className="legal-section-block">
        <h2>12. Account Deletion Requests</h2>
        <p>
          To request deletion of your CHEFNAVI account and associated personal data, please contact our
          support team using the details below from your registered email address. We will verify your
          identity and process eligible deletion requests promptly, subject to any mandatory transaction
          or regulatory recordkeeping obligations.
        </p>
      </section>

      <section id="updates" className="legal-section-block">
        <h2>13. Privacy Policy Updates</h2>
        <p>
          We may update this Privacy Policy from time to time to reflect changes in our platform features,
          third-party integrations, or applicable legal requirements. The updated effective date will always
          be shown at the top of this page.
        </p>
      </section>

      <section id="contact" className="legal-section-block">
        <h2>14. Contact Information</h2>
        <p>
          If you have questions about this Privacy Policy or wish to submit a privacy or account deletion
          request, please contact us:
        </p>
        <ul>
          <li><strong>Platform:</strong> CHEFNAVI</li>
          <li><strong>Email:</strong> support@chefnavi.app</li>
          <li><strong>Phone / WhatsApp:</strong> +91 63790 52630</li>
        </ul>
      </section>
    </LegalPageLayout>
  );
}
