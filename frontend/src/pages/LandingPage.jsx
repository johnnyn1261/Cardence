import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Footer from '../components/Footer';
import {
  CardIcon,
  FolderIcon,
  UsersIcon,
  MicIcon,
  VolumeIcon,
  GamepadIcon,
  GridIcon,
  RocketIcon,
  FlameIcon,
  CheckIcon,
  ChartBarIcon,
  BellIcon,
  FlipIcon
} from '../components/Icons';
import '../styles/landing.css';

export default function LandingPage() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('flashcards');
  const [demoFlipped, setDemoFlipped] = useState(false);

  return (
    <div className="landing">
      {/* Top Navigation */}
      <header className="landing-nav">
        <div className="landing-nav__brand">
          Cardence
        </div>
        <div className="landing-nav__actions">
          {user ? (
            <Link to="/dashboard" className="btn-landing-get-started">
              Go to Dashboard
            </Link>
          ) : (
            <>
              <Link to="/login" className="btn-landing-signin">
                Sign In
              </Link>
              <Link to="/register" className="btn-landing-get-started">
                Get Started
              </Link>
            </>
          )}
        </div>
      </header>

      {/* Hero Section */}
      <section className="landing-hero">
        <div className="landing-hero__badge">
          <span className="landing-hero__badge-dot" />
          Flashcards, Voice Notes & Live Study Modes
        </div>

        <h1 className="landing-hero__title">
          Study decks built for <span>active recall</span>, not passive scrolling.
        </h1>

        <p className="landing-hero__subtitle">
          Build structured collections, attach your own voice recordings to cards, share decks with classmates, and test yourself through solo or live multiplayer games.
        </p>

        <div className="landing-hero__cta-group">
          {user ? (
            <Link to="/dashboard" className="btn-landing-primary">
              Open Your Workspace
            </Link>
          ) : (
            <>
              <Link to="/register" className="btn-landing-primary">
                Create Free Account
              </Link>
              <Link to="/login" className="btn-landing-secondary">
                Sign In
              </Link>
            </>
          )}
        </div>

        {/* Interactive Feature Showcase */}
        <div className="landing-showcase">
          <div className="landing-showcase__tabs">
            <button
              className={`showcase-tab ${activeTab === 'flashcards' ? 'showcase-tab--active' : ''}`}
              onClick={() => setActiveTab('flashcards')}
            >
              <MicIcon size={16} /> Voice Flashcards
            </button>
            <button
              className={`showcase-tab ${activeTab === 'games' ? 'showcase-tab--active' : ''}`}
              onClick={() => setActiveTab('games')}
            >
              <GamepadIcon size={16} /> Arcade Modes
            </button>
            <button
              className={`showcase-tab ${activeTab === 'collections' ? 'showcase-tab--active' : ''}`}
              onClick={() => setActiveTab('collections')}
            >
              <FolderIcon size={16} /> Collections
            </button>
            <button
              className={`showcase-tab ${activeTab === 'social' ? 'showcase-tab--active' : ''}`}
              onClick={() => setActiveTab('social')}
            >
              <UsersIcon size={16} /> Shared Study
            </button>
          </div>

          <div className="landing-showcase__body">
            {activeTab === 'flashcards' && (
              <div className="showcase-panel">
                <div className="showcase-panel__info">
                  <h3>Tactile 3D Cards with Audio</h3>
                  <p>
                    Record pronunciation, mnemonics, or spoken explanations directly onto any card. Study from front-to-back or back-to-front with keyboard shortcuts and auto-play.
                  </p>
                  <ul className="showcase-list">
                    <li><span><CheckIcon size={13} /></span> Built-in browser microphone recorder</li>
                    <li><span><CheckIcon size={13} /></span> Upload MP3, WAV, or OGG clips up to 10MB</li>
                    <li><span><CheckIcon size={13} /></span> Reversible study direction & shuffle loop</li>
                  </ul>
                </div>

                <div className="showcase-mockup">
                  <div
                    className="demo-flashcard-wrapper"
                    onClick={() => setDemoFlipped(!demoFlipped)}
                    title="Click to flip card"
                  >
                    <div className={`demo-flashcard ${demoFlipped ? 'demo-flashcard--flipped' : ''}`}>
                      <div className="demo-flashcard__face">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span className="demo-flashcard__label">Front</span>
                          <span className="mockup-badge" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <VolumeIcon size={12} /> Audio Ready
                          </span>
                        </div>
                        <div className="demo-flashcard__content">
                          ¿Dónde está la biblioteca?
                        </div>
                        <div className="demo-flashcard__footer">
                          <span>Spanish 101 • Card 1 of 24</span>
                          <span style={{ color: 'var(--accent-primary)', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <FlipIcon size={12} /> Click to flip
                          </span>
                        </div>
                      </div>

                      <div className="demo-flashcard__face demo-flashcard__face--back">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span className="demo-flashcard__label">Back</span>
                          <span className="mockup-badge">Translation</span>
                        </div>
                        <div className="demo-flashcard__content">
                          Where is the library?
                        </div>
                        <div className="demo-flashcard__footer">
                          <span>Pronounced: DOHN-deh ehs-TAH...</span>
                          <span style={{ color: 'var(--accent-primary)', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <FlipIcon size={12} /> Flip back
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'games' && (
              <div className="showcase-panel">
                <div className="showcase-panel__info">
                  <h3>Three Distinct Arcade Modes</h3>
                  <p>
                    Break out of standard card flipping. Every deck automatically works with Concentration, Asteroid Defender, and live multiplayer Hot Potato.
                  </p>
                  <ul className="showcase-list">
                    <li><span><CheckIcon size={13} /></span> Concentration: 4x4 memory grid with streak multipliers</li>
                    <li><span><CheckIcon size={13} /></span> Asteroid Defender: fast-paced recall under pressure</li>
                    <li><span><CheckIcon size={13} /></span> Hot Potato: live multiplayer lobby where wrong answers cost -5 pts</li>
                  </ul>
                </div>

                <div className="showcase-mockup">
                  <div className="mockup-card">
                    <div className="mockup-card__left">
                      <div className="mockup-card__icon"><GridIcon size={18} /></div>
                      <div>
                        <div className="mockup-card__title">Concentration Grid</div>
                        <div className="mockup-card__sub">Match pairs • 4x Streak Multiplier</div>
                      </div>
                    </div>
                    <span className="mockup-badge">1,250 PTS</span>
                  </div>
                  <div className="mockup-card">
                    <div className="mockup-card__left">
                      <div className="mockup-card__icon"><RocketIcon size={18} /></div>
                      <div>
                        <div className="mockup-card__title">Asteroid Defender</div>
                        <div className="mockup-card__sub">3 Shields Remaining • Wave 4</div>
                      </div>
                    </div>
                    <span className="mockup-badge">COMBO x6</span>
                  </div>
                  <div className="mockup-card">
                    <div className="mockup-card__left">
                      <div className="mockup-card__icon"><FlameIcon size={18} /></div>
                      <div>
                        <div className="mockup-card__title">Multiplayer Hot Potato</div>
                        <div className="mockup-card__sub">Answer before the fuse runs out</div>
                      </div>
                    </div>
                    <span className="mockup-badge">LIVE LOBBY</span>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'collections' && (
              <div className="showcase-panel">
                <div className="showcase-panel__info">
                  <h3>Structured Collections & Drag-and-Drop</h3>
                  <p>
                    Keep your coursework organized by grouping related decks into collections, pinning favorites to the top, and reordering cards with drag-and-drop.
                  </p>
                  <ul className="showcase-list">
                    <li><span><CheckIcon size={13} /></span> Drag decks directly into collection folders</li>
                    <li><span><CheckIcon size={13} /></span> Custom card ordering plus instant sorting</li>
                    <li><span><CheckIcon size={13} /></span> Global search across collections, decks, and cards</li>
                  </ul>
                </div>

                <div className="showcase-mockup">
                  <div className="mockup-card">
                    <div className="mockup-card__left">
                      <div className="mockup-card__icon"><FolderIcon size={18} /></div>
                      <div>
                        <div className="mockup-card__title">Organic Chemistry II</div>
                        <div className="mockup-card__sub">6 Decks • 184 Flashcards</div>
                      </div>
                    </div>
                    <span className="mockup-badge">Pinned</span>
                  </div>
                  <div className="mockup-card">
                    <div className="mockup-card__left">
                      <div className="mockup-card__icon"><FolderIcon size={18} /></div>
                      <div>
                        <div className="mockup-card__title">Japanese JLPT N4</div>
                        <div className="mockup-card__sub">4 Decks • Audio Enabled</div>
                      </div>
                    </div>
                    <span className="mockup-badge">Shared</span>
                  </div>
                  <div className="mockup-card">
                    <div className="mockup-card__left">
                      <div className="mockup-card__icon"><DeckIcon size={18} /></div>
                      <div>
                        <div className="mockup-card__title">AWS Solutions Architect</div>
                        <div className="mockup-card__sub">Standalone Deck • 75 Cards</div>
                      </div>
                    </div>
                    <span className="mockup-badge">Deck</span>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'social' && (
              <div className="showcase-panel">
                <div className="showcase-panel__info">
                  <h3>Study Together in Real Time</h3>
                  <p>
                    Add study partners, share entire collections with read and edit access, and invite friends into a live Hot Potato lobby with instant notifications.
                  </p>
                  <ul className="showcase-list">
                    <li><span><CheckIcon size={13} /></span> Collaborator permissions on shared collections</li>
                    <li><span><CheckIcon size={13} /></span> Real-time game invites and friend notifications</li>
                    <li><span><CheckIcon size={13} /></span> Track daily study streaks and total study time</li>
                  </ul>
                </div>

                <div className="showcase-mockup">
                  <div className="mockup-card">
                    <div className="mockup-card__left">
                      <div className="mockup-card__icon"><UsersIcon size={18} /></div>
                      <div>
                        <div className="mockup-card__title">Shared Collection: Biology Midterm</div>
                        <div className="mockup-card__sub">3 Collaborators • Synced live</div>
                      </div>
                    </div>
                    <span className="mockup-badge">Active</span>
                  </div>
                  <div className="mockup-card">
                    <div className="mockup-card__left">
                      <div className="mockup-card__icon"><BellIcon size={18} /></div>
                      <div>
                        <div className="mockup-card__title">Live Game Invite</div>
                        <div className="mockup-card__sub">Alex invited you to play Hot Potato</div>
                      </div>
                    </div>
                    <span className="mockup-badge">Join</span>
                  </div>
                  <div className="mockup-card">
                    <div className="mockup-card__left">
                      <div className="mockup-card__icon"><ChartBarIcon size={18} /></div>
                      <div>
                        <div className="mockup-card__title">12-Day Study Streak</div>
                        <div className="mockup-card__sub">340 minutes logged this week</div>
                      </div>
                    </div>
                    <span className="mockup-badge">Streak</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Feature Grid */}
      <section className="landing-features">
        <div className="landing-section-header">
          <h2>Built for focused study sessions</h2>
          <p>Thoughtful tools designed to help you organize material, test recall, and study with friends.</p>
        </div>

        <div className="features-grid">
          <div className="feature-box">
            <div className="feature-box__icon"><MicIcon size={20} /></div>
            <h3>Voice & Audio Notes</h3>
            <p>Record directly from your microphone or attach audio files to practice pronunciation, listening comprehension, and spoken definitions.</p>
          </div>

          <div className="feature-box">
            <div className="feature-box__icon"><GridIcon size={20} /></div>
            <h3>Concentration Grid</h3>
            <p>Pair fronts and backs across a 4x4 memory board. Build consecutive match streaks to multiply your score and beat your personal best.</p>
          </div>

          <div className="feature-box">
            <div className="feature-box__icon"><RocketIcon size={20} /></div>
            <h3>Asteroid Defender</h3>
            <p>Incoming prompts fall toward your base while you pick the matching answer to fire lasers before your shields run out.</p>
          </div>

          <div className="feature-box">
            <div className="feature-box__icon"><FlameIcon size={20} /></div>
            <h3>Multiplayer Hot Potato</h3>
            <p>Open a lobby, invite friends, and pass the ticking potato by answering correctly. Wrong answers cost 5 points and keep the bomb in your hands.</p>
          </div>

          <div className="feature-box">
            <div className="feature-box__icon"><UsersIcon size={20} /></div>
            <h3>Shared Collections</h3>
            <p>Share an entire collection of decks with classmates so everyone can contribute cards, edit definitions, and study from the same set.</p>
          </div>

          <div className="feature-box">
            <div className="feature-box__icon"><CardIcon size={20} /></div>
            <h3>Customizable Reading Space</h3>
            <p>Choose between warm paper light mode or dark studio mode, six color palettes, and four card typefaces including serif, monospace, and dyslexia-friendly options.</p>
          </div>
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="landing-cta">
        <h2>Ready to build your first deck?</h2>
        <p>Create an account in seconds and start organizing your study material.</p>
        <div className="landing-hero__cta-group">
          {user ? (
            <Link to="/dashboard" className="btn-landing-primary">
              Go to Dashboard
            </Link>
          ) : (
            <Link to="/register" className="btn-landing-primary">
              Get Started for Free
            </Link>
          )}
        </div>
      </section>

      <Footer />
    </div>
  );
}
