import { ReactNode } from 'react';
import { motion } from 'framer-motion';

interface CardProps {
  children: ReactNode;
  className?: string;
  hover?: boolean;
  onClick?: () => void;
}

export function Card({ children, className = '', hover = false, onClick }: CardProps) {
  const baseStyles = 'bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm rounded-xl shadow-md p-6 border border-teal-100 dark:border-gray-700';
  const hoverStyles = hover ? 'transition-all duration-300 hover:shadow-xl hover:-translate-y-1 hover:border-teal-300 dark:hover:border-teal-600 cursor-pointer' : '';
  
  const Component = onClick ? motion.div : 'div';
  const motionProps = onClick ? {
    whileHover: { scale: 1.02 },
    whileTap: { scale: 0.98 },
    onClick,
  } : {};
  
  if (onClick) {
    return (
      <Component
        className={`${baseStyles} ${hoverStyles} ${className}`}
        whileHover={{
          scale: 1.02,
          y: -2,
          transition: { duration: 0.2, ease: "easeOut" }
        }}
        whileTap={{
          scale: 0.98,
          transition: { duration: 0.1 }
        }}
        {...motionProps}
      >
        {children}
      </Component>
    );
  }

  return (
    <motion.div
      className={`${baseStyles} ${hoverStyles} ${className}`}
      whileHover={hover ? {
        scale: 1.02,
        y: -2,
        transition: { duration: 0.2, ease: "easeOut" }
      } : {}}
    >
      {children}
    </motion.div>
  );
}

