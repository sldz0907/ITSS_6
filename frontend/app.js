import React from "react";
import { createRoot } from "react-dom/client";
import App from "./src/App.jsx";
import "./styles.css";

createRoot(document.querySelector("#workspace")).render(React.createElement(App));
