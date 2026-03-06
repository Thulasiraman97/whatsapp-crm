import styles from './Toast.module.css';

export default function Toast({ message, isError, visible }) {
    return (
        <div className={`${styles.toast} ${visible ? styles.show : ''} ${isError ? styles.error : styles.success}`}>
            <div className={styles.icon}>{isError ? '✕' : '✓'}</div>
            <span className={styles.message}>{message}</span>
            {visible && <div className={styles.progress} />}
        </div>
    );
}
