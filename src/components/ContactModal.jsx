import { useState } from 'react';

export default function ContactModal({ isOpen, onClose }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);

  if (!isOpen) return null;

  function handleSubmit(e) {
    e.preventDefault();
    setSent(true);
    setTimeout(() => {
      setSent(false);
      setName('');
      setEmail('');
      setPhone('');
      setMessage('');
      onClose();
    }, 1800);
  }

  return (
    <div className="overlay center" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3 style={{ margin: 0 }}>Contact CHEFNAVI</h3>
          <button className="close-btn" onClick={onClose}>×</button>
        </div>

        {sent ? (
          <div className="success-banner">
            Thank you! Your message has been sent to our team. We will get back to you shortly.
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label>Your Name</label>
              <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Naveen M" />
            </div>
            <div className="form-group">
              <label>Email</label>
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
            </div>
            <div className="form-group">
              <label>Phone (optional)</label>
              <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98765 43210" />
            </div>
            <div className="form-group">
              <label>Message</label>
              <textarea required rows={3} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Order inquiry, catering, or feedback..." />
            </div>
            <button type="submit" className="btn btn-primary" style={{ width: '100%', justifyContent: 'center' }}>
              Send Message
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
