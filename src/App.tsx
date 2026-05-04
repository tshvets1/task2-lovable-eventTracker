import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/contexts/AuthContext";
import Layout from "@/components/Layout";
import Index from "./pages/Index.tsx";
import EventDetail from "./pages/EventDetail.tsx";
import Auth from "./pages/Auth.tsx";
import CreateEvent from "./pages/CreateEvent.tsx";
import MyTickets from "./pages/MyTickets.tsx";
import MyEvents from "./pages/MyEvents.tsx";
import CheckIn from "./pages/CheckIn.tsx";
import ReviewQueue from "./pages/ReviewQueue.tsx";
import NotFound from "./pages/NotFound.tsx";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route element={<Layout />}>
              <Route path="/" element={<Index />} />
              <Route path="/events/:id" element={<EventDetail />} />
              <Route path="/auth" element={<Auth />} />
              <Route path="/events/new" element={<CreateEvent />} />
              <Route path="/tickets" element={<MyTickets />} />
              <Route path="/my-events" element={<MyEvents />} />
              <Route path="/events/:id/check-in" element={<CheckIn />} />
              <Route path="/review" element={<ReviewQueue />} />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
