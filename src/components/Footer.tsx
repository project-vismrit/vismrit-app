import React from "react";

export const Footer: React.FC = () => {
  const year = new Date().getFullYear();

  return (
    <footer className="footer">
      <p>&copy; {year} VisMrit. All rights reserved.</p>
    </footer>
  );
};
