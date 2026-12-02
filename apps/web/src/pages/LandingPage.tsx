import { BeyondEnglish } from "@/components/landing/BeyondEnglish";
import { ChecksList } from "@/components/landing/ChecksList";
import { Hero } from "@/components/landing/Hero";
import { HowItWorks } from "@/components/landing/HowItWorks";
import { ClosingCta, LandingFooter } from "@/components/landing/LandingFooter";
import { LandingNav } from "@/components/landing/LandingNav";
import { RealCallStory } from "@/components/landing/RealCallStory";

// The public page at "/". Open to everyone; a logged-in visitor gets an "Open dashboard" link.
export function LandingPage() {
  return (
    <div className="min-h-svh bg-background">
      <LandingNav />
      <main>
        <Hero />
        <HowItWorks />
        <ChecksList />
        <RealCallStory />
        <BeyondEnglish />
        <ClosingCta />
      </main>
      <LandingFooter />
    </div>
  );
}
