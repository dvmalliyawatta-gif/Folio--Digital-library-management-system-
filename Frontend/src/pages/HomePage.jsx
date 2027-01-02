import { useEffect, useState } from "react";
import { apiClient, errorMessage } from "@/services/apiClient";

/** Asks the catalogue for its size, which also shows that the server is reachable. */
const useCatalogueSummary = () => {
  const [summary, setSummary] = useState("Counting the books…");

  useEffect(() => {
    apiClient.http
      .get("/books", { params: { limit: 1 } })
      .then(({ data }) => setSummary(`Books in the catalogue: ${data.total}`))
      .catch((error) => setSummary(errorMessage(error)));
  }, []);

  return summary;
};

export default function HomePage() {
  const summary = useCatalogueSummary();

  return (
    <section className="max-w-2xl">
      <h1 className="text-4xl font-semibold leading-tight sm:text-5xl">
        Reserve a book online, collect it at the desk.
      </h1>
      <p className="mt-5 text-muted-foreground">
        Borrow up to three books at a time. Collect within three days of approval and keep each
        book for 21 days.
      </p>
      <p role="status" className="mt-8 border-l-4 border-accent pl-4">
        {summary}
      </p>
    </section>
  );
}
