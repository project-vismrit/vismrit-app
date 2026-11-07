import React from "react";
import { Link } from "react-router-dom";
import "./AlertSMSBombing.css";

export const AlertSMSBombing: React.FC = () => {
  return (
    <div className="alert-sms-page">
      <nav className="nav" aria-label="Emergency contacts">
        <div className="nav-in">
          <div className="logo">Cyber Safety</div>
          <div className="nav-mid">
            <a className="chip" href="tel:112">
              Emergency <b>112</b>
            </a>
            <a className="chip" href="tel:1930">
              Helpline <b>1930</b>
            </a>
          </div>
          <div className="back-btn">
            <Link to="/" className="chip" style={{ textDecoration: "none" }}>
              ← Back to Home
            </Link>
          </div>
        </div>
      </nav>

      <div className="wrap">
        <header>
          <div>
            <h1>SMS and call bombing: what to do</h1>
            <p>Steps to take whether it is happening to you or not.</p>
          </div>
        </header>

        <div className="cols">
          <section className="col red">
            <div className="col-head">
              <h2>If you are being attacked</h2>
              <p className="sub">Follow these steps in order.</p>
            </div>
            <div className="col-body">
              <ul>
                <li>
                  <span className="m"></span>
                  <div>
                    <h3>Do not respond or share anything</h3>
                    <p>No replies, no links, and never give out an OTP.</p>
                  </div>
                </li>
                <li>
                  <span className="m"></span>
                  <div>
                    <h3>Save your evidence</h3>
                    <p>
                      Screenshots of messages and call log, with numbers and
                      times.
                    </p>
                  </div>
                </li>
                <li>
                  <span className="m"></span>
                  <div>
                    <h3>Report on Sanchar Saathi</h3>
                    <p>
                      Use Chakshu at{" "}
                      <a
                        href="https://sancharsaathi.gov.in"
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        sancharsaathi.gov.in
                      </a>
                      .
                    </p>
                  </div>
                </li>
                <li>
                  <span className="m"></span>
                  <div>
                    <h3>Call 1930 or file a complaint</h3>
                    <p>
                      Register at{" "}
                      <a
                        href="https://cybercrime.gov.in"
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        cybercrime.gov.in
                      </a>{" "}
                      and keep the complaint number.
                    </p>
                  </div>
                </li>
                <li>
                  <span className="m"></span>
                  <div>
                    <h3>Block the numbers, tell your operator</h3>
                    <p>
                      Turn on spam protection and share your complaint number.
                    </p>
                  </div>
                </li>
              </ul>
            </div>
          </section>

          <section className="col teal">
            <div className="col-head">
              <h2>If you are not attacked</h2>
              <p className="sub">Five habits that keep you safe.</p>
            </div>
            <div className="col-body">
              <ul>
                <li>
                  <span className="m"></span>
                  <div>
                    <h3>Check which SIMs are in your name</h3>
                    <p>
                      View them on{" "}
                      <a
                        href="https://sancharsaathi.gov.in"
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Sanchar Saathi
                      </a>{" "}
                      and report unknown ones.
                    </p>
                  </div>
                </li>
                <li>
                  <span className="m"></span>
                  <div>
                    <h3>Register for Do Not Disturb</h3>
                    <p>Through your operator or the TRAI DND app.</p>
                  </div>
                </li>
                <li>
                  <span className="m"></span>
                  <div>
                    <h3>Keep your number private</h3>
                    <p>
                      Avoid unknown websites, prize pages, and free-offer forms.
                    </p>
                  </div>
                </li>
                <li>
                  <span className="m"></span>
                  <div>
                    <h3>Turn on spam protection</h3>
                    <p>
                      Use your phone’s filters and report suspicious messages
                      early.
                    </p>
                  </div>
                </li>
                <li>
                  <span className="m"></span>
                  <div>
                    <h3>Use two-step verification</h3>
                    <p>
                      On email, bank, and social accounts. Never share an OTP.
                    </p>
                  </div>
                </li>
              </ul>
            </div>
          </section>
        </div>

        <p className="decl">
          Declaration: This page gives general guidance only and is not legal
          advice. Please confirm portal names and helpline numbers on the
          official government websites.
        </p>
      </div>
    </div>
  );
};

export default AlertSMSBombing;
