export default function Footer() {
  const currentYear = new Date().getFullYear();
  const version = process.env.NEXT_PUBLIC_APP_VERSION || "1.0.0";

  return (
    <p>
      Piw Project v{version} &copy; {currentYear}
    </p>
  );
}