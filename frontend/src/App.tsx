import { BrowserRouter } from "react-router-dom";
import Brand from "./components/brand";

function App() {
  return (
    <BrowserRouter>
      <div style={{ padding: "24px" }}>
        <Brand />
      </div>
    </BrowserRouter>
  );
}

export default App;
