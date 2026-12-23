/** Puts the keyboard back on the product search, ready for the next item. */
export default function focusSearch(): void {
  // waits for a closing modal; does nothing while another one is open
  setTimeout(() => {
    if (document.querySelector('[role="dialog"]')) return;
    document.getElementById('pos-search')?.focus();
  }, 50);
}
