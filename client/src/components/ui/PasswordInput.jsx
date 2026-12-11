import { useId, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Input } from './Fields.jsx';

export default function PasswordInput(props) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;

  return (
    <Input
      id={id}
      label="Password"
      name="password"
      type={visible ? 'text' : 'password'}
      trailing={
        <button
          className="icon-button password-toggle"
          type="button"
          aria-label="Show password"
          aria-pressed={visible}
          aria-controls={id}
          onClick={() => setVisible(!visible)}
        >
          <Icon size={19} aria-hidden="true" />
        </button>
      }
      {...props}
    />
  );
}
