import { Link } from "react-router-dom";

export default function NotFoundPage() {
  return (
    <section>
      <h1 className="text-3xl font-semibold">Page not found</h1>
      <p className="mt-4">
        Check the address, or{" "}
        <Link to="/" className="text-primary underline">
          go to the home page
        </Link>
        .
      </p>
    </section>
  );
}
