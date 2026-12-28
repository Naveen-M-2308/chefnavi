import { useState } from 'react';

export default function ContactSection() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);

  function handleSubmit(e) {
    e.preventDefault();
    setSent(true);
    setTimeout(() => {
      setSent(false);
      setName('');
      setEmail('');
      setPhone('');
      setMessage('');
    }, 2500);
  }

  return (
    <section
      className="container"
      id="contact-section"
      style={{ paddingTop: 12, paddingBottom: 48 }}
    >
      <div
        style={{
          background: 'var(--surface)',
          border: '1px solid var(--border)',
          borderRadius: 24,
          padding: '36px 28px',
          boxShadow: 'var(--shadow-sm)',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
          gap: 28,
          alignItems: 'center',
        }}
      >
        <div className="contact-info-col">
          <span className="status-pill">Contact CHEFNAVI</span>
          <h2
            style={{
              fontFamily: 'Playfair Display, serif',
              fontSize: 'clamp(24px, 3vw, 34px)',
              margin: '12px 0 10px',
              lineHeight: 1.2,
            }}
          >
            Have a Question or Bulk Order Inquiry?
          </h2>
          <p style={{ color: 'var(--ink-muted)', lineHeight: 1.7, margin: '0 0 18px', fontSize: 15 }}>
            Reach out for order support, catering requests, or kitchen partnerships. Our support
            desk responds promptly every day from 10:00 AM to 11:30 PM.
          </p>
          <div style={{ display: 'grid', gap: 8, fontSize: 14, color: 'var(--ink-muted)' }}>
            <div>📍 Tamil Nadu · Fresh Kitchen Network</div>
            <div>📞 +91 63790 52630 · WhatsApp &amp; Phone Support</div>
            <div>✉️ support@chefnavi.app</div>
          </div>
        </div>

        <div className="contact-form-col">
          {sent ? (
            <div className="success-banner" role="status">
              Thank you! Your message has been sent to our team. We will get back to you shortly.
            </div>
          ) : (
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label htmlFor="contact-sec-name">Your Name</label>
                <input
                  id="contact-sec-name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Naveen M"
                />
              </div>
              <div className="form-group">
                <label htmlFor="contact-sec-email">Email</label>
                <input
                  id="contact-sec-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                />
              </div>
              <div className="form-group">
                <label htmlFor="contact-sec-phone">Phone (optional)</label>
                <input
                  id="contact-sec-phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                />
              </div>
              <div className="form-group">
                <label htmlFor="contact-sec-msg">Message</label>
                <textarea
                  id="contact-sec-msg"
                  required
                  rows={3}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Order inquiry, catering, or feedback..."
                />
              </div>
              <button type="submit" className="btn btn-primary" style={{ width: '100%', justifyContent: 'center' }}>
                Send Message
              </button>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
