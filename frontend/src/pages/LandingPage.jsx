import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Footer from '../components/Footer';
import cardenceLogo from '../assets/cardence.png';
import '../styles/landing.css';

export default function LandingPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState('games');
  const [openFaq, setOpenFaq] = useState(null);

  // Home screen ALWAYS uses default dark mode & default color accent
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', 'dark');
    document.documentElement.setAttribute('data-color', 'teal-navy');
  }, []);

  const toggleFaq = (index) => {
    setOpenFaq(openFaq === index ? null : index);
  };

  const faqs = [
    {
      q: 'What is Cardence and how does it work?',
      a: 'Cardence is a modern, collaborative flashcard learning platform. It enables users to create structured collections, record custom audio for cards, and share collections with study partners with real-time updates.'
    },
    {
      q: 'How does collection sharing with friends work?',
      a: 'You can invite any friend on Cardence to collaborate on a collection. Once accepted, both users can add, edit, and reorder flashcards. Changes sync instantly across both screens without refreshing.'
    },
    {
      q: 'Can I record custom voice audio for foreign language flashcards?',
      a: 'Yes! Cardence includes native browser audio recording backed by MinIO cloud storage. You can record pronunciation directly on the back of any flashcard and play it back during review sessions.'
    },
    {
      q: 'How do Gamified Study Modes like Concentration & Asteroid Defender work?',
      a: 'Gamified Study Modes transform any flashcard deck into an interactive game. Concentration challenges your memory with 3D card-flip matching, while Asteroid Defender is a 60fps arcade shooter where you aim lasers to vaporize incoming term asteroids. Both modes track high scores per deck!'
    },
    {
      q: 'Is Cardence free to use?',
      a: 'Yes, Cardence is completely free to use with full access to shared collections, audio recording, gamified modes, and real-time push notifications.'
    },
    {
      q: 'What happens if a shared collection owner deletes a collection?',
      a: 'Only the original owner has permission to delete a collection. Owners receive a clear confirmation prompt warning how many collaborators will be affected before deletion.'
    }
  ];

  return (
    <div className="landing-page">
      {/* Header */}
      <header className="landing-header">
        <Link to="/" className="landing-header__brand">
          <img src={cardenceLogo} alt="Cardence Logo" className="landing-header__logo" />
          <span className="landing-header__title">Cardence</span>
        </Link>

        <nav className="landing-header__nav">
          <a href="#features" className="landing-header__link">Features</a>
          <a href="#demo" className="landing-header__link">Interactive Demo</a>
          <a href="#how-it-works" className="landing-header__link">How It Works</a>
          <a href="#faq" className="landing-header__link">FAQ</a>
        </nav>

        <div className="landing-header__actions">
          {user ? (
            <Link to="/dashboard" className="btn-landing-get-started">
              Go to Dashboard
            </Link>
          ) : (
            <Link to="/login" className="btn-landing-get-started">
              Get Started
            </Link>
          )}
        </div>
      </header>

      {/* Hero Section */}
      <section className="hero-section">
        <div className="landing-container">
          <div className="hero-badge">
            <span>🎮 NEW</span> Gamified Arcade & 3D Memory Study Modes Now Live!
          </div>
          <h1 className="hero-title">
            Master Any Subject, <br />
            <span className="hero-title__accent">Together in Real Time.</span>
          </h1>
          <p className="hero-subtitle">
            Cardence combines voice-recorded flashcards, real-time shared collections, and intelligent progress tracking into a sleek, seamless workspace designed for collaborative learning.
          </p>

          <div className="hero-cta-group">
            {user ? (
              <Link to="/dashboard" className="btn-landing-get-started">
                Open Your Workspace →
              </Link>
            ) : (
              <>
                <Link to="/register" className="btn-landing-get-started">
                  Get Started for Free →
                </Link>
                <a href="#features" className="btn-landing-secondary">
                  Explore Features
                </a>
              </>
            )}
          </div>

          {/* Interactive Hero Product Showcase Mockup */}
          <div className="product-preview">
            <div className="preview-window-bar">
              <div className="window-dot window-dot--red" />
              <div className="window-dot window-dot--yellow" />
              <div className="window-dot window-dot--green" />
              <span className="preview-window-title">CARDENCE WORKSPACE — SHARED COLLECTION</span>
            </div>
            <div className="preview-content">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <span style={{ fontSize: '1.75rem' }}>📁</span>
                    <h3 style={{ fontSize: '1.5rem', fontWeight: '700', color: '#ffffff', margin: 0 }}>Spanish Vocabulary & Idioms</h3>
                    <span style={{ background: 'rgba(108, 187, 175, 0.2)', border: '1px solid rgba(108, 187, 175, 0.4)', padding: '0.2rem 0.6rem', borderRadius: '999px', fontSize: '0.75rem', color: '#6cbbaf' }}>
                      👥 Shared with 2 Friends
                    </span>
                  </div>
                  <p style={{ color: '#9ca3af', fontSize: '0.875rem', marginTop: '0.4rem' }}>Collaborative collection for conversational Spanish & pronunciation</p>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', marginRight: '0.5rem' }}>
                    <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: '#6cbbaf', color: '#121212', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '700', fontSize: '0.8rem', border: '2px solid #111827' }}>A</div>
                    <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: '#10b981', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '700', fontSize: '0.8rem', border: '2px solid #111827', marginLeft: '-10px' }}>M</div>
                  </div>
                  <span style={{ background: 'rgba(16, 185, 129, 0.15)', color: '#10b981', padding: '0.4rem 0.8rem', borderRadius: '8px', fontSize: '0.8rem', fontWeight: '600' }}>
                    ● Live Sync Active
                  </span>
                </div>
              </div>

              {/* Sample Cards Preview Grid */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1rem' }}>
                <div style={{ background: 'rgba(255, 255, 255, 0.04)', border: '1px solid rgba(255, 255, 255, 0.08)', borderRadius: '12px', padding: '1.25rem' }}>
                  <div style={{ fontSize: '0.75rem', color: '#6cbbaf', fontWeight: '600', textTransform: 'uppercase', marginBottom: '0.5rem' }}>Front</div>
                  <div style={{ fontSize: '1.1rem', fontWeight: '600', color: '#ffffff', marginBottom: '1rem' }}>¿Cómo te va hoy?</div>
                  <div style={{ borderTop: '1px solid rgba(255, 255, 255, 0.06)', paddingTop: '0.75rem' }}>
                    <div style={{ fontSize: '0.75rem', color: '#9ca3af', fontWeight: '600', textTransform: 'uppercase', marginBottom: '0.3rem' }}>Back & Audio</div>
                    <div style={{ fontSize: '0.95rem', color: '#e5e7eb' }}>How is it going with you today?</div>
                    <div style={{ marginTop: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.5rem', background: 'rgba(108, 187, 175, 0.15)', padding: '0.4rem 0.8rem', borderRadius: '8px', border: '1px solid rgba(108, 187, 175, 0.3)' }}>
                      <span>🔊</span>
                      <span style={{ fontSize: '0.8rem', color: '#6cbbaf', fontWeight: '500' }}>como_te_va_native.webm (0:03)</span>
                    </div>
                  </div>
                </div>

                <div style={{ background: 'rgba(255, 255, 255, 0.04)', border: '1px solid rgba(255, 255, 255, 0.08)', borderRadius: '12px', padding: '1.25rem' }}>
                  <div style={{ fontSize: '0.75rem', color: '#6cbbaf', fontWeight: '600', textTransform: 'uppercase', marginBottom: '0.5rem' }}>Front</div>
                  <div style={{ fontSize: '1.1rem', fontWeight: '600', color: '#ffffff', marginBottom: '1rem' }}>Echar de menos</div>
                  <div style={{ borderTop: '1px solid rgba(255, 255, 255, 0.06)', paddingTop: '0.75rem' }}>
                    <div style={{ fontSize: '0.75rem', color: '#9ca3af', fontWeight: '600', textTransform: 'uppercase', marginBottom: '0.3rem' }}>Back & Audio</div>
                    <div style={{ fontSize: '0.95rem', color: '#e5e7eb' }}>To miss someone or something</div>
                    <div style={{ marginTop: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.5rem', background: 'rgba(255, 255, 255, 0.05)', padding: '0.4rem 0.8rem', borderRadius: '8px' }}>
                      <span>🎙️</span>
                      <span style={{ fontSize: '0.8rem', color: '#9ca3af' }}>Voice recording available</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Grid */}
      <section id="features" className="features-section">
        <div className="landing-container">
          <div className="section-header">
            <span className="section-tag">Powerful Capabilities</span>
            <h2 className="section-headline">Everything You Need for Effortless Mastery</h2>
            <p className="section-subtext">
              Engineered with modern web technologies, real-time WebSockets/SSE, and high-performance cloud media storage.
            </p>
          </div>

          <div className="features-grid">
            <div className="feature-card" style={{ borderColor: 'rgba(108, 187, 175, 0.4)', background: 'linear-gradient(135deg, rgba(108, 187, 175, 0.1) 0%, rgba(30, 30, 30, 0.8) 100%)' }}>
              <div className="feature-icon-box">🚀</div>
              <h3 className="feature-card__title">Gamified Study Modes</h3>
              <p className="feature-card__text">
                Train recall with physics-driven Asteroid Defender arcade shooter and 3D Concentration memory grids. Earn combo multipliers and track high scores for every deck.
              </p>
            </div>

            <div className="feature-card">
              <div className="feature-icon-box">👥</div>
              <h3 className="feature-card__title">Real-Time Shared Collections</h3>
              <p className="feature-card__text">
                Invite friends to collaborate on flashcard collections. Both users can add, edit, and organize cards with ownership controls and instant sync.
              </p>
            </div>

            <div className="feature-card">
              <div className="feature-icon-box">🎙️</div>
              <h3 className="feature-card__title">Voice & Audio Flashcards</h3>
              <p className="feature-card__text">
                Record custom audio directly from your browser microphone and attach speech samples to flashcards with MinIO S3-compatible cloud storage.
              </p>
            </div>

            <div className="feature-card">
              <div className="feature-icon-box">⚡</div>
              <h3 className="feature-card__title">Live Push Notifications</h3>
              <p className="feature-card__text">
                Receive instant Server-Sent Event (SSE) notifications for friend requests, shared collection invites, and live collaborator edits without refreshing.
              </p>
            </div>

            <div className="feature-card">
              <div className="feature-icon-box">📁</div>
              <h3 className="feature-card__title">Structured Collections & Decks</h3>
              <p className="feature-card__text">
                Organize flashcard decks inside dedicated collection folders, filter favorites, and manage study materials effortlessly.
              </p>
            </div>

            <div className="feature-card">
              <div className="feature-icon-box">📈</div>
              <h3 className="feature-card__title">Analytics & Daily Streaks</h3>
              <p className="feature-card__text">
                Track your study time, daily review activity, and completion metrics with built-in analytical charts and streak counters.
              </p>
            </div>

            <div className="feature-card">
              <div className="feature-icon-box">🎨</div>
              <h3 className="feature-card__title">Tailored Aesthetics</h3>
              <p className="feature-card__text">
                Personalize your experience with customizable color palettes, dark mode, glassmorphic UI elements, and micro-animations.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Demo Showcase */}
      <section id="demo" className="demo-section">
        <div className="landing-container">
          <div className="section-header">
            <span className="section-tag">Interactive Preview</span>
            <h2 className="section-headline">Experience Cardence Features</h2>
          </div>

          <div className="demo-tabs">
            <button
              className={`demo-tab-btn ${activeTab === 'games' ? 'demo-tab-btn--active' : ''}`}
              onClick={() => setActiveTab('games')}
            >
              🎮 Gamified Arcade & Memory
            </button>
            <button
              className={`demo-tab-btn ${activeTab === 'sharing' ? 'demo-tab-btn--active' : ''}`}
              onClick={() => setActiveTab('sharing')}
            >
              👥 Collaborative Sharing
            </button>
            <button
              className={`demo-tab-btn ${activeTab === 'audio' ? 'demo-tab-btn--active' : ''}`}
              onClick={() => setActiveTab('audio')}
            >
              🎙️ Voice Recording
            </button>
            <button
              className={`demo-tab-btn ${activeTab === 'notifications' ? 'demo-tab-btn--active' : ''}`}
              onClick={() => setActiveTab('notifications')}
            >
              ⚡ Live Sync
            </button>
          </div>

          <div className="demo-display-box">
            {activeTab === 'games' && (
              <div style={{ textAlign: 'center', maxWidth: '650px' }}>
                <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>🎮</div>
                <h3 style={{ fontSize: '1.4rem', fontWeight: '700', color: '#ffffff', marginBottom: '0.75rem' }}>Arcade Shooter & 3D Memory Grid Games</h3>
                <p style={{ color: '#9ca3af', lineHeight: '1.6', marginBottom: '1.5rem' }}>
                  Turn study sessions into high-speed arcade challenges. Test rapid recall with physics-driven Asteroid Defender space shooting and Concentration 3D card-flip matching. High scores persist per deck!
                </p>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1rem', textAlign: 'left' }}>
                  <div style={{ background: 'rgba(255, 255, 255, 0.04)', border: '1px solid rgba(108, 187, 175, 0.3)', borderRadius: '12px', padding: '1rem' }}>
                    <div style={{ color: '#6cbbaf', fontWeight: '700', marginBottom: '0.4rem' }}>🧩 Concentration</div>
                    <p style={{ color: '#9ca3af', fontSize: '0.85rem', margin: 0 }}>Match 3D card pairs with move counters, streak multipliers, voice audio playback, and star ratings.</p>
                  </div>
                  <div style={{ background: 'rgba(255, 255, 255, 0.04)', border: '1px solid rgba(108, 187, 175, 0.3)', borderRadius: '12px', padding: '1rem' }}>
                    <div style={{ color: '#6cbbaf', fontWeight: '700', marginBottom: '0.4rem' }}>🚀 Asteroid Defender</div>
                    <p style={{ color: '#9ca3af', fontSize: '0.85rem', margin: 0 }}>60fps canvas space shooter with rotating turret defense, crater rock physics, particle explosions, and lasers.</p>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'sharing' && (
              <div style={{ textAlign: 'center', maxWidth: '600px' }}>
                <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>🤝</div>
                <h3 style={{ fontSize: '1.4rem', fontWeight: '700', color: '#ffffff', marginBottom: '0.75rem' }}>Collaborative Collection Workspace</h3>
                <p style={{ color: '#9ca3af', lineHeight: '1.6' }}>
                  Share collections with study partners in one click. Non-owners enjoy full editing rights while original owners maintain collection deletion control.
                </p>
              </div>
            )}

            {activeTab === 'audio' && (
              <div style={{ textAlign: 'center', maxWidth: '600px' }}>
                <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>🎙️</div>
                <h3 style={{ fontSize: '1.4rem', fontWeight: '700', color: '#ffffff', marginBottom: '0.75rem' }}>Integrated Audio Flashcard Studio</h3>
                <p style={{ color: '#9ca3af', lineHeight: '1.6' }}>
                  Record speech clips directly on cards. Perfect for language pronunciation, music ear training, and voice annotations.
                </p>
              </div>
            )}

            {activeTab === 'notifications' && (
              <div style={{ textAlign: 'center', maxWidth: '600px' }}>
                <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>🔔</div>
                <h3 style={{ fontSize: '1.4rem', fontWeight: '700', color: '#ffffff', marginBottom: '0.75rem' }}>Smart Notification Drawer</h3>
                <p style={{ color: '#9ca3af', lineHeight: '1.6' }}>
                  Group activity updates by collection with badge counts. Real-time updates appear immediately without page refreshes and auto-expire after 24 hours.
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="how-it-works-section">
        <div className="landing-container">
          <div className="section-header">
            <span className="section-tag">Simple Workflow</span>
            <h2 className="section-headline">Start Learning in 3 Easy Steps</h2>
          </div>

          <div className="steps-grid">
            <div className="step-card">
              <div className="step-number">01</div>
              <h3 className="step-title">Create Collections & Decks</h3>
              <p className="step-desc">
                Organize your study material into collections, add front/back flashcards, and attach voice recordings.
              </p>
            </div>

            <div className="step-card">
              <div className="step-number">02</div>
              <h3 className="step-title">Invite Friends & Collaborate</h3>
              <p className="step-desc">
                Share collections with friends. Accept invites directly from your notifications drawer and build study sets together.
              </p>
            </div>

            <div className="step-card">
              <div className="step-number">03</div>
              <h3 className="step-title">Review & Track Progress</h3>
              <p className="step-desc">
                Study with interactive card flips, test your recall, and monitor daily progress and review streaks.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section id="faq" className="faq-section">
        <div className="landing-container">
          <div className="section-header">
            <span className="section-tag">Got Questions?</span>
            <h2 className="section-headline">Frequently Asked Questions</h2>
          </div>

          <div className="faq-list">
            {faqs.map((faq, idx) => (
              <div key={idx} className={`faq-item ${openFaq === idx ? 'faq-item--open' : ''}`}>
                <button className="faq-question" onClick={() => toggleFaq(idx)}>
                  <span>{faq.q}</span>
                  <span className="faq-toggle-icon">+</span>
                </button>
                {openFaq === idx && (
                  <div className="faq-answer">
                    {faq.a}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Banner */}
      <section className="cta-banner-section">
        <div className="landing-container">
          <div className="cta-banner">
            <h2 className="cta-banner__title">Ready to Elevate Your Learning?</h2>
            <p className="cta-banner__sub">
              Join Cardence today and start building collaborative, voice-enhanced flashcard collections.
            </p>
            <Link to="/register" className="btn-landing-get-started" style={{ padding: '0.9rem 2.2rem', fontSize: '1.1rem' }}>
              Get Started for Free →
            </Link>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
