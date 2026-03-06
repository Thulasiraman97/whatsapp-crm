import styles from './Spinner.module.css';

export default function Spinner({ size = 24, text = '' }) {
    return (
        <div className={styles.container}>
            <div className={styles.spinner} style={{ width: size, height: size }} />
            {text && <span className={styles.text}>{text}</span>}
        </div>
    );
}
