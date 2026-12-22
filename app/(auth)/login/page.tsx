import { Suspense } from "react";
import { ShieldCheck, FileText, Sparkles, BookOpen } from "lucide-react";
import { LoginForm } from "@/components/auth/login-form";
import { ThemeToggle } from "@/components/theme/theme-toggle";

export const metadata = {
  title: "Sign In",
  description: "Sign in to your VDVS School Paper Generator account.",
};

const HIGHLIGHTS = [
  {
    icon: BookOpen,
    title: "Bilingual Question Bank",
    desc: "Organize English, Gujarati & Hindi questions by class, subject, chapter and topic.",
  },
  {
    icon: FileText,
    title: "Instant PDF, Word & OMR",
    desc: "Generate print-ready exam papers, answer keys, solutions, and OMR sheets in seconds.",
  },
  {
    icon: ShieldCheck,
    title: "Role-Based School Portals",
    desc: "Dedicated workspaces for School Admins, Teachers, and Students.",
  },
];

export default function LoginPage() {
  return (
    <main className="vh-100 overflow-hidden container-fluid p-0 bg-body-tertiary">
      <div className="row g-0 h-100">
        {/* Left Brand Showcase */}
        <div
          className="col-lg-6 d-none d-lg-flex flex-column justify-content-between p-4 p-xl-5 text-white position-relative overflow-hidden h-100"
          style={{
            background: "linear-gradient(135deg, #0f172a 0%, #1e1b4b 55%, #312e81 100%)",
          }}
        >
          {/* Decorative glow */}
          <div
            className="position-absolute rounded-circle"
            style={{
              width: 420,
              height: 420,
              top: -120,
              right: -120,
              background: "radial-gradient(circle, rgba(99,102,241,0.32) 0%, transparent 70%)",
              pointerEvents: "none",
            }}
          />

          <div className="d-flex align-items-center gap-3 position-relative z-1">
            <img
              src="/images/logo.png"
              alt="VDVS Paper Gen"
              className="rounded-3 bg-white p-1 shadow-sm object-fit-contain"
              style={{ width: 42, height: 42 }}
            />
            <div>
              <div className="fw-bold fs-5 lh-1">VDVS Paper Gen</div>
              <div className="small text-white text-opacity-75">
                Academic Assessment Suite
              </div>
            </div>
          </div>

          <div className="my-auto py-2 position-relative z-1" style={{ maxWidth: 460 }}>
            <span className="badge rounded-pill bg-white bg-opacity-10 border border-white border-opacity-25 text-white px-3 py-1 mb-2 d-inline-flex align-items-center gap-2 small">
              <Sparkles size={13} />
              Smart School Examination Platform
            </span>
            <h1 className="h2 fw-bold mb-2 text-white">
              Create, manage &amp; deliver exam papers effortlessly.
            </h1>
            <p className="small text-white text-opacity-75 mb-3">
              Built for modern schools to streamline question authoring, paper blueprinting, and online assessments.
            </p>

            <div className="d-flex flex-column gap-2">
              {HIGHLIGHTS.map((item) => (
                <div
                  key={item.title}
                  className="d-flex align-items-start gap-3 p-2 px-3 rounded-3"
                  style={{
                    backgroundColor: "rgba(255, 255, 255, 0.06)",
                    border: "1px solid rgba(255, 255, 255, 0.1)",
                  }}
                >
                  <div
                    className="d-inline-flex align-items-center justify-content-center rounded-2 flex-shrink-0"
                    style={{
                      width: 36,
                      height: 36,
                      backgroundColor: "rgba(99, 102, 241, 0.35)",
                      color: "#e0e7ff",
                    }}
                  >
                    <item.icon size={18} />
                  </div>
                  <div>
                    <div className="fw-semibold small text-white">{item.title}</div>
                    <div className="small text-white text-opacity-75" style={{ fontSize: 12 }}>
                      {item.desc}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="small text-white text-opacity-50 position-relative z-1">
            &copy; {new Date().getFullYear()} VDVS School Portal. All rights reserved.
          </div>
        </div>

        {/* Right Sign-In Panel */}
        <div className="col-12 col-lg-6 d-flex flex-column h-100 p-4 p-xl-5 overflow-y-auto">
          <div className="d-flex align-items-center justify-content-between mb-2">
            <div className="d-flex d-lg-none align-items-center gap-2">
              <img
                src="/images/logo.png"
                alt="VDVS Paper Gen"
                className="rounded bg-white p-1 border object-fit-contain"
                style={{ width: 32, height: 32 }}
              />
              <span className="fw-bold text-body">VDVS Paper Gen</span>
            </div>
            <div className="ms-auto">
              <ThemeToggle />
            </div>
          </div>

          <div className="my-auto mx-auto w-100" style={{ maxWidth: 420 }}>
            <Suspense>
              <LoginForm />
            </Suspense>
          </div>
        </div>
      </div>
    </main>
  );
}
