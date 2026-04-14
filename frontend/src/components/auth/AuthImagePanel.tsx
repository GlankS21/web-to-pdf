import React from 'react'
import { theme } from '../../styles/theme'
import bgImage from '../../assets/background.webp'

interface AuthImagePanelProps {
  isSignUp: boolean
}

const AuthImagePanel: React.FC<AuthImagePanelProps> = ({ isSignUp }) => (
  <div
    style={{
      position: 'absolute',
      top: 0,
      bottom: 0,
      width: '50%',
      left: isSignUp ? '0%' : '50%',
      transition: `left ${theme.transition.dur} ${theme.transition.ease}`,
      willChange: 'left',
      background: theme.colors.bgPage,
      padding: `${theme.spacing.lg}px`,
      zIndex: 10,
      pointerEvents: 'none',
    }}
  >
    {/* Rounded image card */}
    <div
      style={{
        width: '100%',
        height: '100%',
        borderRadius: theme.radius.xl,
        overflow: 'hidden',
        backgroundImage: `url(${bgImage})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        position: 'relative',
      }}
    >
      {/* Dark gradient overlay */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background:
            'linear-gradient(to top, rgba(0,0,0,0.72) 0%, rgba(0,0,0,0.2) 55%, rgba(0,0,0,0.05) 100%)',
        }}
      />

      {/* Decorative white frame */}
      <div
        style={{
          position: 'absolute',
          top: '10%',
          left: '8%',
          width: '48%',
          height: '48%',
          border: '1.5px solid rgba(255,255,255,0.55)',
          borderRadius: theme.radius.sm,
        }}
      />

      {/* "Welcome" text — signin mode */}
      <div
        style={{
          position: 'absolute',
          bottom: 40,
          left: 40,
          right: 40,
          zIndex: 1,
          opacity: isSignUp ? 0 : 1,
          transform: isSignUp ? 'translateY(14px)' : 'translateY(0)',
          transition: `opacity 0.3s ${theme.transition.ease} ${
            isSignUp ? '0s' : '0.32s'
          }, transform 0.3s ${theme.transition.ease} ${isSignUp ? '0s' : '0.32s'}`,
        }}
      >
        <h2
          style={{
            fontSize: theme.font.size.hero,
            fontWeight: theme.font.weight.bold,
            color: '#fff',
            marginBottom: theme.spacing.xs,
            lineHeight: 1.25,
          }}
        >
          Welcome to
          <br />
          WEB CONVERT
        </h2>
        <p
          style={{
            fontSize: theme.font.size.base,
            color: theme.colors.successText,
          }}
        >
          Transform your website with one click !
        </p>
      </div>

      {/* "Get Started" text — signup mode */}
      <div
        style={{
          position: 'absolute',
          bottom: 40,
          left: 40,
          right: 40,
          zIndex: 1,
          opacity: isSignUp ? 1 : 0,
          transform: isSignUp ? 'translateY(0)' : 'translateY(14px)',
          transition: `opacity 0.3s ${theme.transition.ease} ${
            isSignUp ? '0.32s' : '0s'
          }, transform 0.3s ${theme.transition.ease} ${isSignUp ? '0.32s' : '0s'}`,
        }}
      >
        <h2
          style={{
            fontSize: theme.font.size.hero,
            fontWeight: theme.font.weight.bold,
            color: '#fff',
            marginBottom: theme.spacing.xs,
            lineHeight: 1.25,
          }}
        >
          Get Started
          <br />
          with Us
        </h2>
        <p
          style={{
            fontSize: theme.font.size.base,
            color: theme.colors.successText,
          }}
        >
          Transform your website with one click !
        </p>
      </div>
    </div>
  </div>
)

export default AuthImagePanel
