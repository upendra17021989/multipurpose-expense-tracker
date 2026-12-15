package com.app.newsstudio;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface NewsProjectRepository extends JpaRepository<NewsProject, Long> {
    List<NewsProject> findByAccountIdOrderByUpdatedAtDesc(Long accountId);
    Optional<NewsProject> findByIdAndAccountId(Long id, Long accountId);
    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @org.springframework.data.jpa.repository.Query("select p from NewsProject p where p.id = :id and p.accountId = :accountId")
    Optional<NewsProject> lockOwned(@org.springframework.data.repository.query.Param("id") Long id, @org.springframework.data.repository.query.Param("accountId") Long accountId);
}
