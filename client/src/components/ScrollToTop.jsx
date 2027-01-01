import { useEffect } from "react";
import { useLocation } from "react-router-dom";

// Resets the scroll position to the top on every route change, so opening a
// template/blog (or navigating to any page) always starts from the top instead
// of inheriting the previous page's scroll offset. Renders nothing.
const ScrollToTop = () => {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return null;
};

export default ScrollToTop;
