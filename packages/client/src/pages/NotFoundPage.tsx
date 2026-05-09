import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Header } from "@/components/header";

export default function NotFoundPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[var(--background)] overflow-hidden">
      <Header />
      <div className="flex-1 flex flex-col items-center justify-center p-4 relative z-10">
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: "spring", stiffness: 200, damping: 20 }}
          className="text-center flex flex-col items-center"
        >
          <motion.h1 
            className="text-[150px] md:text-[200px] font-black leading-none text-transparent bg-clip-text bg-gradient-to-br from-[var(--fun-blue)] to-[var(--fun-card-purple)]"
            style={{ fontFamily: "var(--font-outfit)" }}
            animate={{ 
              y: [0, -20, 0],
            }}
            transition={{ 
              repeat: Infinity, 
              duration: 4, 
              ease: "easeInOut" 
            }}
          >
            404
          </motion.h1>
          
          <h2 className="text-3xl md:text-5xl font-bold text-[var(--foreground)] mt-4 mb-6" style={{ fontFamily: "var(--font-outfit)" }}>
            Oops! Are you lost? 🕵️‍♂️
          </h2>
          
          <p className="text-lg text-[var(--muted-foreground)] max-w-md mx-auto mb-10 font-medium">
            The page you're looking for has been replaced by an AI, or it just doesn't exist anymore.
          </p>
          
          <Link to="/">
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              className="px-8 py-4 bg-[var(--fun-blue)] text-white font-bold rounded-2xl shadow-[4px_4px_0px_0px_rgba(0,0,0,0.1)] hover:shadow-none hover:translate-y-1 transition-all text-lg"
            >
              Take Me Home 🚀
            </motion.button>
          </Link>
        </motion.div>
      </div>

      {/* Background blobs for aesthetics */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-[var(--fun-blue)]/10 rounded-full blur-[100px] -z-10 pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-[500px] h-[500px] bg-[var(--fun-card-purple)]/10 rounded-full blur-[120px] -z-10 pointer-events-none" />
    </div>
  );
}
