import type { Config } from "tailwindcss";
import animate from "tailwindcss-animate";

export default {
  darkMode: ["class"],
  // Lớp `hover:` chỉ áp khi có chuột: trên điện thoại màu rê chuột bị "dính" lại sau khi chạm.
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    container: {
      center: true,
      padding: "1rem",
      screens: { "2xl": "1280px" },
    },
    extend: {
      fontSize: {
        xs: ["var(--text-xs)", { lineHeight: "calc(16rem / 17)" }],
        sm: ["var(--text-sm)", { lineHeight: "calc(20rem / 17)" }],
        base: ["var(--text-base)", { lineHeight: "calc(24rem / 17)" }],
        lg: ["var(--text-lg)", { lineHeight: "calc(28rem / 17)" }],
        xl: ["var(--text-xl)", { lineHeight: "calc(28rem / 17)" }],
        "2xl": ["var(--text-2xl)", { lineHeight: "calc(32rem / 17)" }],
      },
      colors: {
        soft: "var(--soft)",
        // Nền khi rê chuột, dùng chung toàn app: đặt --hover-bg là đổi mọi nơi.
        hover: "var(--hover-bg, color-mix(in srgb, hsl(var(--foreground)) 8%, hsl(var(--card))))",
        warn: "var(--warn)",
        ok: "var(--ok)",
        del: "var(--del)",
        ke: "var(--ke)",
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        gold: "hsl(var(--gold))",
      },
      boxShadow: {
        sm: "var(--shadow-soft)",
      },
      borderRadius: {
        xl: "18px",
        lg: "14px",
        md: "14px",
        sm: "8px",
        sheet: "28px",
      },
      fontFamily: {
        sans: ['"Be Vietnam Pro"', "system-ui", "sans-serif"],
        serif: ['"Noto Serif"', "Georgia", "serif"],
      },
    },
  },
  plugins: [animate],
} satisfies Config;
