import { useState } from "react";
import { errorMessage } from "@/services/apiClient";

/** Runs a form action and tracks its loading, error and success states. */
export default function useSubmit(action) {
  const [state, setState] = useState({ loading: false, error: "", done: "" });

  const submit = async (event) => {
    event.preventDefault();
    setState({ loading: true, error: "", done: "" });
    try {
      setState({ loading: false, error: "", done: await action() });
    } catch (error) {
      setState({ loading: false, error: errorMessage(error), done: "" });
    }
  };

  return { ...state, submit };
}