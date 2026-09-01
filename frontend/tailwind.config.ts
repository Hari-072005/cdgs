import type { Config } from 'tailwindcss'

const config: Config = {
  darkMode: 'class',
  content: [
    './index.html',
    './src/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        // Inter for ALL UI text — JetBrains Mono strictly for code contexts
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      colors: {
        // Restrained near-black foundation
        bg: {
          base:     '#070A0F',
          surface:  '#0D1117',
          elevated: '#111720',
          hover:    '#1A2233',
          active:   '#1E2A3D',
        },
        border: {
          DEFAULT:  '#202938',
          hover:    '#2B3748',
          focus:    '#4F6BFF',
          muted:    '#161E2B',
        },
        // Primary text hierarchy
        text: {
          primary:   '#F5F7FA',
          secondary: '#9AA4B2',
          muted:     '#667085',
          disabled:  '#3D4A5C',
          inverse:   '#111827',
        },
        // Accent — used sparingly
        accent: {
          DEFAULT:  '#4F6BFF',
          hover:    '#3B5AF5',
          active:   '#2E4EF0',
          violet:   '#7C6CFF',
          secondary:'#3B82F6',
          muted:    'rgba(79, 107, 255, 0.12)',
        },
        // Semantic status
        status: {
          success: '#22C55E',
          warning: '#F59E0B',
          error:   '#EF4444',
          info:    '#3B82F6',
          queued:  '#F59E0B',
          running: '#3B82F6',
          failed:  '#EF4444',
          retrying:'#8B5CF6',
        },
        // Light theme surfaces (used via CSS vars)
        light: {
          bg:       '#F7F8FA',
          surface:  '#FFFFFF',
          elevated: '#F0F2F5',
          border:   '#E5E7EB',
          hover:    '#F3F4F6',
        },
        // Legacy compatibility aliases
        brand: {
          DEFAULT: '#4F6BFF',
          500:     '#4F6BFF',
          400:     '#7C8FFF',
          600:     '#3B5AF5',
          300:     '#9AAAFF',
        },
        pipeline: {
          queued:   '#F59E0B',
          running:  '#3B82F6',
          success:  '#22C55E',
          failed:   '#EF4444',
          retrying: '#8B5CF6',
        },
      },
      borderRadius: {
        sm:  '4px',
        DEFAULT: '6px',
        md:  '8px',
        lg:  '10px',
        xl:  '12px',
        '2xl': '16px',
        full: '9999px',
      },
      boxShadow: {
        'sm':      '0 1px 2px 0 rgba(0,0,0,0.4)',
        'DEFAULT': '0 2px 4px 0 rgba(0,0,0,0.4)',
        'md':      '0 4px 8px -2px rgba(0,0,0,0.5)',
        'lg':      '0 8px 16px -4px rgba(0,0,0,0.5)',
        'xl':      '0 12px 24px -6px rgba(0,0,0,0.6)',
        'accent':  '0 0 0 3px rgba(79, 107, 255, 0.2)',
        // Light mode shadows
        'light-sm':  '0 1px 2px 0 rgba(0,0,0,0.05)',
        'light-md':  '0 4px 8px -2px rgba(0,0,0,0.1)',
        'light-lg':  '0 8px 24px -4px rgba(0,0,0,0.12)',
      },
      animation: {
        'fade-in':    'fadeIn 0.18s ease-out forwards',
        'slide-up':   'slideUp 0.22s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'slide-down': 'slideDown 0.22s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'slide-in-right': 'slideInRight 0.24s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'scale-in':   'scaleIn 0.18s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'shimmer':    'shimmer 1.8s linear infinite',
        'pulse-dot':  'pulseDot 2s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'pipeline-flow': 'pipelineFlow 2.4s linear infinite',
      },
      keyframes: {
        fadeIn: {
          from: { opacity: '0' },
          to:   { opacity: '1' },
        },
        slideUp: {
          from: { opacity: '0', transform: 'translateY(6px)' },
          to:   { opacity: '1', transform: 'translateY(0)' },
        },
        slideDown: {
          from: { opacity: '0', transform: 'translateY(-6px)' },
          to:   { opacity: '1', transform: 'translateY(0)' },
        },
        slideInRight: {
          from: { opacity: '0', transform: 'translateX(12px)' },
          to:   { opacity: '1', transform: 'translateX(0)' },
        },
        scaleIn: {
          from: { opacity: '0', transform: 'scale(0.96)' },
          to:   { opacity: '1', transform: 'scale(1)' },
        },
        shimmer: {
          '0%':   { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
        pulseDot: {
          '0%, 100%': { opacity: '1' },
          '50%':      { opacity: '0.4' },
        },
        pipelineFlow: {
          '0%':   { strokeDashoffset: '100' },
          '100%': { strokeDashoffset: '0' },
        },
      },
      transitionDuration: {
        '150': '150ms',
        '200': '200ms',
        '300': '300ms',
        '500': '500ms',
      },
    },
  },
  plugins: [],
}

export default config
