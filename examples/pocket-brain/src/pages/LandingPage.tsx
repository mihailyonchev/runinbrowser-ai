import { useState } from "react";
import {
  Nav,
  Hero,
  ProofStrip,
  Bento,
  ToolsSpotlight,
  DevSection,
  Models,
  Comparison,
  Process,
  FAQ,
  Newsletter,
  Closing,
  QuickStart,
  Verify,
} from "../features/landing/components";
import styles from "./LandingPage.module.css";

export default function Landing() {
  const [email, setEmail] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState<"idle" | "success" | "error">("idle");

  const handleNewsletterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setSubmitStatus("idle");

    try {
      const response = await fetch(
        "https://qhablahneaxtlctthytc.supabase.co/functions/v1/super-responder",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ email }),
        },
      );

      if (response.ok) {
        setSubmitStatus("success");
        setEmail("");
      } else {
        setSubmitStatus("error");
      }
    } catch {
      setSubmitStatus("error");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className={styles.landingPage}>
      <Nav />
      <div>
        <Hero />
        <ProofStrip />
        <QuickStart />
        <Bento />
        <Verify />
        <ToolsSpotlight />
        <Models />
        <Comparison />
        <Process />
        <DevSection />
        <FAQ />
        <Newsletter
          email={email}
          setEmail={setEmail}
          isSubmitting={isSubmitting}
          submitStatus={submitStatus}
          onSubmit={handleNewsletterSubmit}
        />
      </div>
      <Closing />
    </div>
  );
}
