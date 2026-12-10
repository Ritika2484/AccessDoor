import { LazyMotion, m, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  ArrowUpRight,
  ClipboardCheck,
  Compass,
  HeartHandshake,
  MapPin,
  Plus,
} from 'lucide-react';
import { Link } from 'react-router';
import PlaceCollection from '../components/PlaceCollection.jsx';
import Button from '../components/ui/Button.jsx';
import ImageWithFallback from '../components/ui/ImageWithFallback.jsx';
import { Card } from '../components/ui/Surfaces.jsx';
import {
  discoveryCategories,
  featureLabels,
  featuredPlaces,
  heroImage,
} from '../data/places.js';
import { usePlaceSearch } from '../services/usePlaceSearch.js';

const loadMotionFeatures = () =>
  import('../services/motionFeatures.js').then(
    ({ default: features }) => features,
  );

const steps = [
  {
    title: 'Discover',
    Icon: Compass,
    copy: 'Browse places by the accessibility features that matter to you.',
  },
  {
    title: 'Check',
    Icon: ClipboardCheck,
    copy: 'Read the details before you head out, including what the community knows and what’s still unknown.',
  },
  {
    title: 'Contribute',
    Icon: HeartHandshake,
    copy: 'Share an observation from your visit to help someone else plan theirs.',
  },
];

export default function HomePage() {
  const reduceMotion = useReducedMotion();
  const { places, source } = usePlaceSearch({ demosOnly: true });

  return (
    <>
      <section className="home-hero" aria-labelledby="hero-title">
        <div className="container hero-layout">
          <LazyMotion features={loadMotionFeatures} strict>
            <m.div
              className="hero-copy"
              initial={reduceMotion ? false : { opacity: 0, y: 9 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: reduceMotion ? 0 : 0.38 }}
            >
              <p className="hero-kicker">
                <MapPin aria-hidden="true" size={16} /> Community accessibility
                map
              </p>
              <h1 id="hero-title">
                Accessibility <span>Without Barriers.</span>
              </h1>
              <p className="hero-description">
                Find places that fit your accessibility needs. Check step-free
                entrances, accessible restrooms, and other details shared by the
                community before you go.
              </p>
              <div className="hero-actions">
                <Button to="/explore">
                  Explore Accessible Places{' '}
                  <ArrowRight size={19} aria-hidden="true" />
                </Button>
                <Button to="/contribute" variant="secondary">
                  Contribute a Place
                </Button>
              </div>
            </m.div>
          </LazyMotion>
          <ImageWithFallback
            src={heroImage}
            alt="Two friends chatting as they cross a garden courtyard, one using a wheelchair"
            className="hero-image"
            loading="eager"
            fetchPriority="high"
          />
        </div>
      </section>

      <section
        className="section categories-section"
        aria-labelledby="category-title"
      >
        <div className="container">
          <div className="section-heading">
            <h2 id="category-title">Explore by accessibility need</h2>
            <p>Start with the features that make a place work for you.</p>
          </div>
          <div className="category-grid">
            {discoveryCategories.map(({ feature, Icon, description }) => (
              <Card
                as={Link}
                to="/explore"
                state={{ feature }}
                className="category-card"
                key={feature}
              >
                <div className="category-card-top">
                  <span className="category-icon">
                    <Icon size={22} aria-hidden="true" />
                  </span>
                  <ArrowUpRight
                    className="category-arrow"
                    size={19}
                    aria-hidden="true"
                  />
                </div>
                <h3>{featureLabels[feature]}</h3>
                <p>{description}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section
        className="section how-section"
        aria-labelledby="steps-heading"
        id="how-it-works"
        tabIndex={-1}
      >
        <div className="container">
          <div className="section-heading centered-heading">
            <h2 id="steps-heading">How it works</h2>
            <p>Plan your next visit, then share what you learn.</p>
          </div>
          <ol className="steps-grid" aria-labelledby="steps-heading">
            {steps.map(({ title, Icon, copy }) => (
              <li key={title}>
                <span className="step-icon">
                  <Icon size={26} aria-hidden="true" />
                </span>
                <h3>{title}</h3>
                <p>{copy}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section
        className="section featured-section"
        aria-labelledby="featured-title"
      >
        <div className="container">
          <div className="section-toolbar">
            <div className="section-heading">
              <h2 id="featured-title">Featured demo places</h2>
              <p>
                See how accessibility details are displayed for fictional venues
                in Bengaluru.
              </p>
            </div>
            <Button to="/explore" variant="secondary">
              Explore places <ArrowRight size={18} aria-hidden="true" />
            </Button>
          </div>
          <PlaceCollection places={featuredPlaces(places)} source={source} />
        </div>
      </section>

      <section className="community-section" aria-labelledby="community-title">
        <div className="container">
          <div className="community-panel">
            <div>
              <h2 id="community-title">
                Help make more places easier to find.
              </h2>
              <p>
                A detail from your visit could help someone else decide where to
                go.
              </p>
            </div>
            <Button to="/contribute" variant="light">
              <Plus size={20} aria-hidden="true" /> Contribute a Place
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}
