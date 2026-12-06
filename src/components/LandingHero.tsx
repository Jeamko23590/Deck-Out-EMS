import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import '../styles/landing-hero.css'

export function LandingHero() {
  const [videoSource, setVideoSource] = useState<string>()
  const videoRef = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
    const applyPreference = () => {
      const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
      if (preference.matches || connection?.saveData) { videoRef.current?.pause(); setVideoSource(undefined) }
      else {
        setVideoSource(`${import.meta.env.BASE_URL}images/categories/landing-hero-quality.mp4`)
        void videoRef.current?.play().catch(() => {
        // Some browsers block background playback; leave the video paused.
      })
      }
    }
    applyPreference()
    preference.addEventListener('change', applyPreference)
    return () => preference.removeEventListener('change', applyPreference)
  }, [])

  return (
    <section className="landing-hero" aria-labelledby="landing-hero-title">
      <video
        ref={videoRef}
        className="landing-hero__image"
        src={videoSource}
        poster={`${import.meta.env.BASE_URL}images/categories/landing-hero-quality-poster.webp`}
        autoPlay
        muted
        loop
        playsInline
        preload="none"
        aria-hidden="true"
        width={3840}
        height={1920}
      />
      <div className="container landing-hero__inner">
        <div className="landing-hero__copy">
          <p className="eyebrow"><span className="eyebrow__bar" aria-hidden="true" />Welcome to Decked Out</p>
          <h1 id="landing-hero-title">Gather.<br />Play.<br /><span>Compete.</span></h1>
          <p className="landing-hero__description">
            Find your game, meet your next rival, and make yourself at home.
            Tournaments, cards, and club gear — all at Decked Out Cafe.
          </p>
          <div className="landing-hero__actions">
            <Link to="/tournaments" className="btn btn--primary">Explore tournaments</Link>
            <Link to="/merchandise" className="btn btn--ghost">Shop the collection</Link>
          </div>
          <Link to="/games" className="landing-hero__games">Find your game community</Link>
        </div>
      </div>
    </section>
  )
}
