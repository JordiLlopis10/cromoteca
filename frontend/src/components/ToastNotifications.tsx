import { ToastContainer } from 'react-toastify';

export function ToastNotifications() {
  return <ToastContainer position="bottom-right" autoClose={5000} newestOnTop theme="colored" />;
}
