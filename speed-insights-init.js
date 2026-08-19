/**
 * Vercel Speed Insights Initialization
 * This script initializes Speed Insights tracking for the GO RESUME application.
 * 
 * For static HTML sites, we use the inline script approach as recommended
 * in the Vercel Speed Insights documentation.
 */

(function() {
  // Initialize the Speed Insights queue
  window.si = window.si || function () { 
    (window.siq = window.siq || []).push(arguments); 
  };
})();
